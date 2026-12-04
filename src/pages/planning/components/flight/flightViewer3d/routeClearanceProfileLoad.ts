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

export type RouteClearanceProfileLoadResult =
  | { terrainStatus: 'unavailable'; profile: null; reason: 'timeout' | 'error' | 'empty' }
  | {
      terrainStatus: 'ready' | 'partial';
      profile: RouteTerrainProfilePoint[];
      /** timeout: 25 秒で打ち切ったが、取れた地点があった */
      reason: 'success' | 'timeout';
    };

/**
 * 25 秒で打ち切っても、それまでに取れた地点は返す。
 * 打ち切り後は、まだ始めていないタイル取得を始めない（進行中の取得は結果に入れない）。
 */
export async function loadRouteClearanceProfileForViewer(
  plan: FlightPlan,
  options: RouteTerrainProfileOptions = {},
  timeoutMs: number = ROUTE_CLEARANCE_PROFILE_TIMEOUT_MS,
): Promise<RouteClearanceProfileLoadResult> {
  let stopped = false;
  let latestProgress: RouteTerrainProfilePoint[] | null = null;
  const mergedOptions: RouteTerrainProfileOptions = {
    sampleNm: ROUTE_CLEARANCE_SAMPLE_NM,
    useClearancePathSampling: true,
    ...options,
    shouldStopTileFetch: () => stopped || (options.shouldStopTileFetch?.() ?? false),
    onProfileProgress: (points) => {
      if (!stopped) latestProgress = points;
      options.onProfileProgress?.(points);
    },
  };

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<'timeout'>((resolve) => {
    timeoutId = setTimeout(() => {
      stopped = true;
      resolve('timeout');
    }, timeoutMs);
  });

  const settle = (
    profile: RouteTerrainProfilePoint[] | null,
    timedOut: boolean,
  ): RouteClearanceProfileLoadResult => {
    if (!profile?.length) {
      return { terrainStatus: 'unavailable', profile: null, reason: timedOut ? 'timeout' : 'empty' };
    }
    const terrainStatus = deriveRouteClearanceTerrainStatus(profile);
    if (terrainStatus === 'unavailable') {
      return { terrainStatus: 'unavailable', profile: null, reason: timedOut ? 'timeout' : 'empty' };
    }
    return { terrainStatus, profile, reason: timedOut ? 'timeout' : 'success' };
  };

  try {
    const outcome = await Promise.race([
      buildRouteTerrainProfile(plan, mergedOptions).then((profile) => ({
        kind: 'done' as const,
        profile,
      })),
      timeoutPromise.then(() => ({ kind: 'timeout' as const })),
    ]);
    if (outcome.kind === 'timeout') {
      return settle(latestProgress, true);
    }
    return settle(outcome.profile, false);
  } catch {
    if (stopped) return settle(latestProgress, true);
    return { terrainStatus: 'unavailable', profile: null, reason: 'error' };
  } finally {
    stopped = true;
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  }
}
