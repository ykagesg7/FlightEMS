import type { RouteTerrainProfilePoint } from './routeTerrainProfile';

/** 経路中心線で地形が取れた地点のうち、最も高い地形とその地点の計画高度 */
export type RouteClearanceTerrainSummary = {
  /** 地形の最高点（ft） */
  maxTerrainFt: number;
  /** 地形の最高点での計画高度（ft） */
  plannedFtAtMaxTerrain: number;
  /** 差 = 計画高度 − 地形（ft）。負なら計画高度が地形より低い */
  differenceFt: number;
  /** 地形の最高点の、出発からの距離（nm） */
  distanceNmAtMaxTerrain: number;
  /** 地形が取れた地点数 */
  knownCount: number;
  /** 全地点数 */
  totalCount: number;
};

export function summarizeRouteClearanceTerrain(
  profile: RouteTerrainProfilePoint[] | null | undefined,
): RouteClearanceTerrainSummary | null {
  if (!profile?.length) return null;
  let best: RouteTerrainProfilePoint | null = null;
  let knownCount = 0;
  for (const point of profile) {
    if (!point.terrainKnown || point.terrainFt === null || !Number.isFinite(point.terrainFt)) {
      continue;
    }
    knownCount += 1;
    if (!best || point.terrainFt > best.terrainFt!) {
      best = point;
    }
  }
  if (!best || best.terrainFt === null) return null;
  return {
    maxTerrainFt: best.terrainFt,
    plannedFtAtMaxTerrain: best.plannedFt,
    differenceFt: best.plannedFt - best.terrainFt,
    distanceNmAtMaxTerrain: best.distanceNm,
    knownCount,
    totalCount: profile.length,
  };
}

export function formatClearanceFeet(ft: number): string {
  const rounded = Math.round(ft);
  const sign = rounded < 0 ? '−' : '';
  return `${sign}${Math.abs(rounded).toLocaleString('en-US')}`;
}
