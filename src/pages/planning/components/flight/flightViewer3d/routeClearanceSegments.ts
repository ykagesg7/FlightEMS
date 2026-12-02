import type { RouteTerrainProfilePoint } from './routeTerrainProfile';

export const CLEARANCE_THRESHOLD_CHOICES_FT = [500, 1000, 1500, 2000] as const;

export type ClearanceThresholdFt = (typeof CLEARANCE_THRESHOLD_CHOICES_FT)[number];

export const DEFAULT_CLEARANCE_THRESHOLD_FT: ClearanceThresholdFt = 1000;

export function parseClearanceThresholdFt(raw: unknown): ClearanceThresholdFt {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_CLEARANCE_THRESHOLD_FT;
  }
  const rounded = Math.round(raw);
  return CLEARANCE_THRESHOLD_CHOICES_FT.includes(rounded as ClearanceThresholdFt)
    ? (rounded as ClearanceThresholdFt)
    : DEFAULT_CLEARANCE_THRESHOLD_FT;
}

/** 余裕がしきい値「未満」なら真（赤区間） */
export function isInsufficientClearance(clearanceFt: number, thresholdFt: number): boolean {
  return clearanceFt < thresholdFt;
}

export type RouteClearancePolylineSegment = {
  insufficient: boolean;
  points: RouteTerrainProfilePoint[];
};

/**
 * 連続する同じ判定の点をまとめ、描画用ポリライン区間に分割する（中心線サンプル点ベース）。
 */
export function splitRouteTerrainProfileByClearance(
  profile: RouteTerrainProfilePoint[],
  thresholdFt: number,
): RouteClearancePolylineSegment[] {
  if (profile.length === 0) return [];
  if (profile.length === 1) {
    const only = profile[0]!;
    return [
      {
        insufficient: isInsufficientClearance(only.clearanceFt, thresholdFt),
        points: [only, only],
      },
    ];
  }

  const tagged = profile.map((p) => ({
    point: p,
    insufficient: isInsufficientClearance(p.clearanceFt, thresholdFt),
  }));

  const segments: RouteClearancePolylineSegment[] = [];
  let runStart = 0;
  for (let i = 1; i <= tagged.length; i++) {
    const atEnd = i === tagged.length;
    const prevFlag = tagged[i - 1]!.insufficient;
    const boundary =
      atEnd || tagged[i]!.insufficient !== prevFlag;
    if (!boundary) continue;

    const run = tagged.slice(runStart, i).map((t) => t.point);
    if (run.length === 1) {
      const bridge = run[0]!;
      segments.push({ insufficient: prevFlag, points: [bridge, bridge] });
    } else {
      segments.push({ insufficient: prevFlag, points: run });
    }
    runStart = i;
  }

  return segments;
}