import type { FlightPlan } from '../../../../../types';
import {
  elevationMetersAtDemPixel,
  imageDataIsAllGsiDemNoData,
} from './gsiDemPngAnalysis';
import { buildGsiDemTileUrl } from './gsiDemPngTerrainProvider';
import { GsiDemTileCache, getSharedGsiDemTileCache, gsiDemTileKey } from './gsiDemTileCache';
import { GSI_PREVIEW_MAX_FETCH_LEVEL } from './gsiTileConfig';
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
};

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
): Promise<DemTilePixelBuffer | null> {
  const key = gsiDemTileKey(level, tileX, tileY);
  const cachedPixels = pixelCache.get(key);
  if (cachedPixels) return cachedPixels;

  const skip = cache.shouldSkipNetworkFetch(level, tileX, tileY);
  if (skip) return null;

  const inflight = inFlightTileFetches.get(key);
  if (inflight) return inflight;

  const url = buildGsiDemTileUrl(level, tileX, tileY);
  const promise = (async (): Promise<DemTilePixelBuffer | null> => {
    try {
      const response = await fetchFn(url);
      const decoded = await decodeDemTileFromResponse(response);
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
  })();

  inFlightTileFetches.set(key, promise);
  return promise;
}

export type TerrainSampleAtLatLon = {
  terrainFt: number | null;
  terrainKnown: boolean;
};

export async function terrainSampleAtLatLon(
  lat: number,
  lon: number,
  level: number,
  cache: GsiDemTileCache,
  pixelCache: Map<string, DemTilePixelBuffer>,
  fetchFn: typeof fetch,
): Promise<TerrainSampleAtLatLon> {
  const { tileX, tileY, pixelX, pixelY } = latLonToGsiDemTilePixel(lat, lon, level);
  const buffer = await loadDemTilePixels(level, tileX, tileY, cache, pixelCache, fetchFn);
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

/**
 * 経路沿いの地形・計画高度・余裕プロファイル（Cesium 非依存）。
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

  const pathSamples = samplePlannedRoutePath(plan, sampleNm, useClearancePathSampling);
  if (!pathSamples?.length) return null;

  const points: RouteTerrainProfilePoint[] = [];
  for (const sample of pathSamples) {
    const sampleTerrain = await terrainSampleAtLatLon(
      sample.lat,
      sample.lon,
      level,
      cache,
      pixelCache,
      fetchFn,
    );
    const plannedFt = sample.plannedFt;
    const clearanceFt =
      sampleTerrain.terrainKnown && sampleTerrain.terrainFt !== null
        ? plannedFt - sampleTerrain.terrainFt
        : null;
    points.push({
      distanceNm: sample.distanceNm,
      lat: sample.lat,
      lon: sample.lon,
      terrainFt: sampleTerrain.terrainFt,
      plannedFt,
      clearanceFt,
      terrainKnown: sampleTerrain.terrainKnown,
    });
  }

  return points;
}

/** テスト用: 進行中のタイル fetch をクリア */
export function resetRouteTerrainInFlightFetchesForTests(): void {
  inFlightTileFetches.clear();
}