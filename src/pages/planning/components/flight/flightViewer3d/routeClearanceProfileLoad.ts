import type { FlightPlan } from '../../../../../types';
import { deriveRouteClearanceTerrainStatus } from './routeClearanceProfileStatus';
import {
  buildRouteTerrainProfile,
  type RouteTerrainProfileOptions,
  type RouteTerrainProfilePoint,
} from './routeTerrainProfile';

/** 3D ビューア起動 15s に余裕を持たせ、長い山岳経路の逐次 DEM 取得上限として 25s〔推定〕 */
export const ROUTE_CLEARANCE_PROFILE_TIMEOUT_MS = 25_000;

/**
 * 余裕判定の DEM サンプル間隔（nm）。
 * 地上ルート描画（0.12nm）より粗く、MBE→KMC 規模で 25s 内に完了させる。
 * 折れ点・レグ中点は routeSegmentGeometry の clearance サンプラーで追加する。
 */
export const ROUTE_CLEARANCE_SAMPLE_NM = 0.5;

export class RouteClearanceProfileTimeoutError extends Error {
  constructor() {
    super('route clearance profile timed out');
    this.name = 'RouteClearanceProfileTimeoutError';
  }
}

export async function buildRouteTerrainProfileWithTimeout(
  plan: FlightPlan,
  options: RouteTerrainProfileOptions = {},
  timeoutMs: number = ROUTE_CLEARANCE_PROFILE_TIMEOUT_MS,
): Promise<RouteTerrainProfilePoint[] | null> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      buildRouteTerrainProfile(plan, options),
      new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => {
          reject(new RouteClearanceProfileTimeoutError());
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  }
}

export type RouteClearanceProfileLoadResult =
  | { terrainStatus: 'unavailable'; profile: null; reason: 'timeout' | 'error' | 'empty' }
  | {
      terrainStatus: 'ready' | 'partial';
      profile: RouteTerrainProfilePoint[];
      reason: 'success';
    };

export async function loadRouteClearanceProfileForViewer(
  plan: FlightPlan,
  options: RouteTerrainProfileOptions = {},
  timeoutMs: number = ROUTE_CLEARANCE_PROFILE_TIMEOUT_MS,
): Promise<RouteClearanceProfileLoadResult> {
  const mergedOptions: RouteTerrainProfileOptions = {
    sampleNm: ROUTE_CLEARANCE_SAMPLE_NM,
    useClearancePathSampling: true,
    ...options,
  };
  try {
    const profile = await buildRouteTerrainProfileWithTimeout(plan, mergedOptions, timeoutMs);
    if (!profile?.length) {
      return { terrainStatus: 'unavailable', profile: null, reason: 'empty' };
    }
    const terrainStatus = deriveRouteClearanceTerrainStatus(profile);
    if (terrainStatus === 'unavailable') {
      return { terrainStatus: 'unavailable', profile: null, reason: 'empty' };
    }
    return { terrainStatus, profile, reason: 'success' };
  } catch (e: unknown) {
    if (e instanceof RouteClearanceProfileTimeoutError) {
      return { terrainStatus: 'unavailable', profile: null, reason: 'timeout' };
    }
    return { terrainStatus: 'unavailable', profile: null, reason: 'error' };
  }
}