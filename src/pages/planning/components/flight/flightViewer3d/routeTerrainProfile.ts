import type { FlightPlan } from '../../../../../types';
import {
  elevationMetersAtDemPixel,
  imageDataIsAllGsiDemNoData,
} from './gsiDemPngAnalysis';
import { buildGsiDemTileUrl } from './gsiDemPngTerrainProvider';
import { GsiDemTileCache, getSharedGsiDemTileCache, gsiDemTileKey } from './gsiDemTileCache';
import { AsyncConcurrencyLimiter } from './asyncConcurrencyLimiter';
import { GSI_PREVIEW_MAX_FETCH_LEVEL, gsiDemTileIntersectsJapanBounds } from './gsiTileConfig';
import { GROUND_ROUTE_SAMPLE_NM } from './flightViewerGroundRoute';
import {
  breakpointsFromFlightPlan,
  sampleRoutePathAtIntervalNm,
  sampleRoutePathForClearanceProfile,
} from '../../../profile/routeSegmentGeometry';

const METERS_TO_FEET = 3.280839895;

export type RouteTerrainProfilePoint = {
  distanceNm: number;
  lat: number;
  lon: number;
  /** 地形が取得できたときのみ数値。未取得は null（0 ft と混同しない） */
  terrainFt: number | null;
  plannedFt: number;
  clearanceFt: number | null;
  terrainKnown: boolean;
};

export type DemTilePixelBuffer = {
  data: Uint8ClampedArray;
  width: number;
  height: number;
};

export type RouteTerrainProfileOptions = {
  sampleNm?: number;
  /** true のとき折れ点・レグ中点をサンプルに追加（余裕プロファイル専用） */
  useClearancePathSampling?: boolean;
  demLevel?: number;
  tileCache?: GsiDemTileCache;
  /** 同一タイルの RGB を保持（elevated タイルの再 fetch 防止） */
  tilePixelCache?: Map<string, DemTilePixelBuffer>;
  fetchFn?: typeof fetch;
  /** 余裕判定が同時に取る DEM タイル数の上限（既定 6） */
  tileFetchConcurrency?: number;
  /** true を返すと、まだ始めていないタイル取得を始めない（打ち切り用） */
  shouldStopTileFetch?: () => boolean;
  /** 地点の地形が1つ以上確定するたびに、現在のプロファイル（コピー）を渡す */
  onProfileProgress?: (points: RouteTerrainProfilePoint[]) => void;
  /** テスト用: 応答から画素を読む処理の差し替え */
  decodeTileResponse?: (
    response: Response,
  ) => Promise<DemTilePixelBuffer | 'nodata' | 'missing'>;
};

/** 余裕判定の DEM タイル同時取得数の上限 */
export const ROUTE_CLEARANCE_TILE_FETCH_CONCURRENCY = 6;

function imageDataFromCanvas(
  canvas: HTMLCanvasElement,
): DemTilePixelBuffer | 'nodata' | 'missing' {
  const ctx = canvas.getContext('2d');
  if (!ctx) return 'missing';
  const imageData = ctx.getImageData(0, 0, 256, 256);
  if (imageDataIsAllGsiDemNoData(imageData.data, 256, 256)) return 'nodata';
  return { data: imageData.data, width: 256, height: 256 };
}

/** Image+canvas フォールバック（テストからも利用） */
export async function decodeDemTileWithHtmlImage(blob: Blob): Promise<DemTilePixelBuffer | 'nodata' | 'missing'> {
  const ImageCtor = globalThis.Image;
  if (typeof ImageCtor === 'undefined') return 'missing';
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const img = new ImageCtor();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('missing');
          return;
        }
        ctx.drawImage(img, 0, 0, 256, 256);
        resolve(imageDataFromCanvas(canvas));
      } catch {
        resolve('missing');
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve('missing');
    };
    img.src = url;
  });
}

/** テスト・フォールバック確認用 */
export async function decodeDemTileFromResponse(
  response: Response,
): Promise<DemTilePixelBuffer | 'nodata' | 'missing'> {
  if (!response.ok) return 'missing';
  const blob = await response.blob();
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob);
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');
      if (!ctx) return decodeDemTileWithHtmlImage(blob);
      ctx.drawImage(bitmap, 0, 0);
      return imageDataFromCanvas(canvas);
    } catch {
      return decodeDemTileWithHtmlImage(blob);
    }
  }
  return decodeDemTileWithHtmlImage(blob);
}

/** Web Mercator（地理院タイル）で緯度経度をタイル座標と画素へ */
export function latLonToGsiDemTilePixel(
  lat: number,
  lon: number,
  level: number,
): { tileX: number; tileY: number; pixelX: number; pixelY: number } {
  const n = 2 ** level;
  const xFloat = ((lon + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const yFloat =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  const tileX = Math.floor(xFloat);
  const tileY = Math.floor(yFloat);
  const pixelX = Math.min(255, Math.max(0, Math.round((xFloat - tileX) * 256)));
  const pixelY = Math.min(255, Math.max(0, Math.round((yFloat - tileY) * 256)));
  return { tileX, tileY, pixelX, pixelY };
}

/** テスト向け: RGBA バッファから標高 ft */
export function terrainFtFromDemPixelBuffer(
  buffer: DemTilePixelBuffer,
  pixelX: number,
  pixelY: number,
): number {
  const m = elevationMetersAtDemPixel(buffer.data, buffer.width, pixelX, pixelY);
  return m * METERS_TO_FEET;
}

const inFlightTileFetches = new Map<string, Promise<DemTilePixelBuffer | null>>();

async function loadDemTilePixels(
  level: number,
  tileX: number,
  tileY: number,
  cache: GsiDemTileCache,
  pixelCache: Map<string, DemTilePixelBuffer>,
  fetchFn: typeof fetch,
  limiter: AsyncConcurrencyLimiter,
  shouldStop: () => boolean,
  decodeResponse: (
    response: Response,
  ) => Promise<DemTilePixelBuffer | 'nodata' | 'missing'>,
): Promise<DemTilePixelBuffer | null> {
  const key = gsiDemTileKey(level, tileX, tileY);
  const cachedPixels = pixelCache.get(key);
  if (cachedPixels) return cachedPixels;

  if (!gsiDemTileIntersectsJapanBounds(level, tileX, tileY)) return null;

  const skip = cache.shouldSkipNetworkFetch(level, tileX, tileY);
  if (skip) return null;

  const inflight = inFlightTileFetches.get(key);
  if (inflight) return inflight;

  const url = buildGsiDemTileUrl(level, tileX, tileY);
  const promise = limiter.run(async (): Promise<DemTilePixelBuffer | null> => {
    if (shouldStop()) return null;
    try {
      const response = await fetchFn(url);
      const decoded = await decodeResponse(response);
      if (decoded === 'missing') {
        cache.set(level, tileX, tileY, 'missing');
        return null;
      }
      if (decoded === 'nodata') {
        cache.set(level, tileX, tileY, 'nodata');
        return null;
      }
      cache.set(level, tileX, tileY, 'elevated');
      pixelCache.set(key, decoded);
      return decoded;
    } catch {
      cache.set(level, tileX, tileY, 'missing');
      return null;
    } finally {
      inFlightTileFetches.delete(key);
    }
    });

  inFlightTileFetches.set(key, promise);
  return promise;
}

export type TerrainSampleAtLatLon = {
  terrainFt: number | null;
  terrainKnown: boolean;
};

type DemTileLoadContext = {
  limiter: AsyncConcurrencyLimiter;
  shouldStop: () => boolean;
  decodeResponse: (
    response: Response,
  ) => Promise<DemTilePixelBuffer | 'nodata' | 'missing'>;
};

const defaultTileLoadContext = (): DemTileLoadContext => ({
  limiter: new AsyncConcurrencyLimiter(ROUTE_CLEARANCE_TILE_FETCH_CONCURRENCY),
  shouldStop: () => false,
  decodeResponse: decodeDemTileFromResponse,
});

export async function terrainSampleAtLatLon(
  lat: number,
  lon: number,
  level: number,
  cache: GsiDemTileCache,
  pixelCache: Map<string, DemTilePixelBuffer>,
  fetchFn: typeof fetch,
  context: DemTileLoadContext = defaultTileLoadContext(),
): Promise<TerrainSampleAtLatLon> {
  const { tileX, tileY, pixelX, pixelY } = latLonToGsiDemTilePixel(lat, lon, level);
  const buffer = await loadDemTilePixels(
    level,
    tileX,
    tileY,
    cache,
    pixelCache,
    fetchFn,
    context.limiter,
    context.shouldStop,
    context.decodeResponse,
  );
  if (!buffer) {
    return { terrainFt: null, terrainKnown: false };
  }
  return {
    terrainFt: terrainFtFromDemPixelBuffer(buffer, pixelX, pixelY),
    terrainKnown: true,
  };
}

/** routeSegments 未生成時は null */
export function samplePlannedRoutePath(
  plan: FlightPlan,
  sampleNm: number = GROUND_ROUTE_SAMPLE_NM,
  useClearancePathSampling = false,
) {
  const breakpoints = breakpointsFromFlightPlan(plan);
  if (!breakpoints) return null;
  if (useClearancePathSampling) {
    return sampleRoutePathForClearanceProfile(breakpoints, sampleNm);
  }
  return sampleRoutePathAtIntervalNm(breakpoints, sampleNm);
}

function cloneProfile(points: RouteTerrainProfilePoint[]): RouteTerrainProfilePoint[] {
  return points.map((p) => ({ ...p }));
}

/**
 * 経路沿いの地形・計画高度・余裕プロファイル（Cesium 非依存）。
 * タイルは経路順に、同時に最大 tileFetchConcurrency 枚まで取る。同じタイルは1回だけ取る。
 */
export async function buildRouteTerrainProfile(
  plan: FlightPlan,
  options: RouteTerrainProfileOptions = {},
): Promise<RouteTerrainProfilePoint[] | null> {
  const sampleNm = options.sampleNm ?? GROUND_ROUTE_SAMPLE_NM;
  const useClearancePathSampling = options.useClearancePathSampling ?? false;
  const level = options.demLevel ?? GSI_PREVIEW_MAX_FETCH_LEVEL;
  const cache = options.tileCache ?? getSharedGsiDemTileCache();
  const pixelCache = options.tilePixelCache ?? new Map<string, DemTilePixelBuffer>();
  const fetchFn = options.fetchFn ?? fetch;
  const context: DemTileLoadContext = {
    limiter: new AsyncConcurrencyLimiter(
      options.tileFetchConcurrency ?? ROUTE_CLEARANCE_TILE_FETCH_CONCURRENCY,
    ),
    shouldStop: options.shouldStopTileFetch ?? (() => false),
    decodeResponse: options.decodeTileResponse ?? decodeDemTileFromResponse,
  };
  const onProgress = options.onProfileProgress;

  const pathSamples = samplePlannedRoutePath(plan, sampleNm, useClearancePathSampling);
  if (!pathSamples?.length) return null;

  const points: RouteTerrainProfilePoint[] = pathSamples.map((sample) => ({
    distanceNm: sample.distanceNm,
    lat: sample.lat,
    lon: sample.lon,
    terrainFt: null,
    plannedFt: sample.plannedFt,
    clearanceFt: null,
    terrainKnown: false,
  }));

  // 経路順に、タイルごとの地点番号をまとめる
  const tileOrder: string[] = [];
  const samplesByTile = new Map<
    string,
    { tileX: number; tileY: number; indexes: number[] }
  >();
  pathSamples.forEach((sample, index) => {
    const { tileX, tileY } = latLonToGsiDemTilePixel(sample.lat, sample.lon, level);
    const key = gsiDemTileKey(level, tileX, tileY);
    let entry = samplesByTile.get(key);
    if (!entry) {
      entry = { tileX, tileY, indexes: [] };
      samplesByTile.set(key, entry);
      tileOrder.push(key);
    }
    entry.indexes.push(index);
  });

  const fillFromBuffer = (indexes: number[], buffer: DemTilePixelBuffer | null) => {
    if (!buffer) return;
    for (const index of indexes) {
      const sample = pathSamples[index]!;
      const point = points[index]!;
      const { pixelX, pixelY } = latLonToGsiDemTilePixel(sample.lat, sample.lon, level);
      const terrainFt = terrainFtFromDemPixelBuffer(buffer, pixelX, pixelY);
      point.terrainFt = terrainFt;
      point.terrainKnown = true;
      point.clearanceFt = point.plannedFt - terrainFt;
    }
  };

  await Promise.all(
    tileOrder.map(async (key) => {
      const entry = samplesByTile.get(key)!;
      const buffer = await loadDemTilePixels(
        level,
        entry.tileX,
        entry.tileY,
        cache,
        pixelCache,
        fetchFn,
        context.limiter,
        context.shouldStop,
        context.decodeResponse,
      );
      fillFromBuffer(entry.indexes, buffer);
      if (buffer && onProgress) onProgress(cloneProfile(points));
    }),
  );

  return points;
}

/** テスト用: 進行中のタイル fetch をクリア */
export function resetRouteTerrainInFlightFetchesForTests(): void {
  inFlightTileFetches.clear();
}