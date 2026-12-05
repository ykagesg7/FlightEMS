import type { RouteTerrainProfilePoint } from './routeTerrainProfile';

export const CLEARANCE_THRESHOLD_CHOICES_FT = [500, 1000, 1500, 2000] as const;

export type ClearanceThresholdFt = (typeof CLEARANCE_THRESHOLD_CHOICES_FT)[number];

export const DEFAULT_CLEARANCE_THRESHOLD_FT: ClearanceThresholdFt = 1000;

/**
 * 経路線・断面図を赤くする境目。差（計画高度 − 地形）がこれ「未満」、つまりマイナスの区間だけを赤にする。
 * しきい値ボタン（500〜2000 ft）は赤の判定には使わず、断面図の目安線にだけ使う。
 */
export const RED_CLEARANCE_BELOW_FT = 0;

export function parseClearanceThresholdFt(raw: unknown): ClearanceThresholdFt {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_CLEARANCE_THRESHOLD_FT;
  }
  const rounded = Math.round(raw);
  return CLEARANCE_THRESHOLD_CHOICES_FT.includes(rounded as ClearanceThresholdFt)
    ? (rounded as ClearanceThresholdFt)
    : DEFAULT_CLEARANCE_THRESHOLD_FT;
}

export type ClearancePointClass = 'insufficient' | 'sufficient' | 'unknown';

export function classifyClearancePoint(
  point: RouteTerrainProfilePoint,
  thresholdFt: number,
): ClearancePointClass {
  if (!point.terrainKnown || point.clearanceFt === null) {
    return 'unknown';
  }
  return point.clearanceFt < thresholdFt ? 'insufficient' : 'sufficient';
}

/** 余裕がしきい値「未満」なら真（赤区間）。地形未取得は偽 */
export function isInsufficientClearance(point: RouteTerrainProfilePoint, thresholdFt: number): boolean {
  return classifyClearancePoint(point, thresholdFt) === 'insufficient';
}

/** 隣接サンプル間は両端の地形の大きい方で余裕を判定（サンプル間の尾根取りこぼし軽減） */
export function clearanceInsufficientBetweenPoints(
  a: RouteTerrainProfilePoint,
  b: RouteTerrainProfilePoint,
  thresholdFt: number,
): boolean {
  if (!a.terrainKnown || !b.terrainKnown || a.terrainFt === null || b.terrainFt === null) {
    return false;
  }
  const plannedMin = Math.min(a.plannedFt, b.plannedFt);
  const terrainMax = Math.max(a.terrainFt, b.terrainFt);
  return plannedMin - terrainMax < thresholdFt;
}

function effectiveClearanceClass(
  profile: RouteTerrainProfilePoint[],
  index: number,
  thresholdFt: number,
): ClearancePointClass {
  const point = profile[index]!;
  const pointClass = classifyClearancePoint(point, thresholdFt);
  if (pointClass === 'insufficient') return 'insufficient';
  const prevEdge =
    index > 0 && clearanceInsufficientBetweenPoints(profile[index - 1]!, point, thresholdFt);
  const nextEdge =
    index < profile.length - 1 &&
    clearanceInsufficientBetweenPoints(point, profile[index + 1]!, thresholdFt);
  if (prevEdge || nextEdge) return 'insufficient';
  return pointClass;
}

export type RouteClearancePolylineSegment = {
  insufficient: boolean;
  points: RouteTerrainProfilePoint[];
};

function segmentInsufficientFromClass(klass: ClearancePointClass): boolean {
  return klass === 'insufficient';
}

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
    const klass = classifyClearancePoint(only, thresholdFt);
    return [
      {
        insufficient: segmentInsufficientFromClass(klass),
        points: [only, only],
      },
    ];
  }

  const tagged = profile.map((p, index) => ({
    point: p,
    klass: effectiveClearanceClass(profile, index, thresholdFt),
  }));

  const segments: RouteClearancePolylineSegment[] = [];
  let runStart = 0;
  for (let i = 1; i <= tagged.length; i++) {
    const atEnd = i === tagged.length;
    const prevKlass = tagged[i - 1]!.klass;
    const boundary = atEnd || tagged[i]!.klass !== prevKlass;
    if (!boundary) continue;

    const run = tagged.slice(runStart, i).map((t) => t.point);
    if (run.length === 1) {
      const bridge = run[0]!;
      segments.push({
        insufficient: segmentInsufficientFromClass(prevKlass),
        points: [bridge, bridge],
      });
    } else {
      segments.push({
        insufficient: segmentInsufficientFromClass(prevKlass),
        points: run,
      });
    }
    runStart = i;
  }

  return segments;
}

/**
 * 差（計画高度 − 地形）がマイナスの区間を赤にする区切り。経路線・断面図・警告枠で同じ判定を使う。
 * 隣接サンプル間は両端の地形の大きい方で判定する（既存の取りこぼし軽減と同じ）。
 */
export function splitRouteTerrainProfileByNegativeClearance(
  profile: RouteTerrainProfilePoint[],
): RouteClearancePolylineSegment[] {
  return splitRouteTerrainProfileByClearance(profile, RED_CLEARANCE_BELOW_FT);
}
