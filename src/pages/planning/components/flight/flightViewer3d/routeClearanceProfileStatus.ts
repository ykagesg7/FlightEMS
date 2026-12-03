import type { RouteTerrainProfilePoint } from './routeTerrainProfile';

export type RouteClearanceTerrainStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'partial'
  | 'unavailable';

export function countTerrainKnownPoints(profile: RouteTerrainProfilePoint[]): {
  knownCount: number;
  totalCount: number;
} {
  const totalCount = profile.length;
  const knownCount = profile.filter((p) => p.terrainKnown).length;
  return { knownCount, totalCount };
}

/** プロファイルから描画可否付きの状態を導出（loading / idle は呼び出し側） */
export function deriveRouteClearanceTerrainStatus(
  profile: RouteTerrainProfilePoint[] | null,
): 'ready' | 'partial' | 'unavailable' {
  if (!profile?.length) return 'unavailable';
  const { knownCount, totalCount } = countTerrainKnownPoints(profile);
  if (knownCount === 0) return 'unavailable';
  if (knownCount < totalCount) return 'partial';
  return 'ready';
}

export function profileHasJudgedClearanceSegments(
  profile: RouteTerrainProfilePoint[],
  thresholdFt: number,
): boolean {
  return profile.some(
    (p) => p.terrainKnown && p.clearanceFt !== null && p.clearanceFt < thresholdFt,
  );
}