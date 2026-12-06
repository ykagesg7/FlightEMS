import type { RouteTerrainProfilePoint } from './routeTerrainProfile';

export const CLEARANCE_THRESHOLD_CHOICES_FT = [500, 1000, 1500, 2000] as const;

export type ClearanceThresholdFt = (typeof CLEARANCE_THRESHOLD_CHOICES_FT)[number];

export const DEFAULT_CLEARANCE_THRESHOLD_FT: ClearanceThresholdFt = 1000;

/**
 * 赤の判定は差（計画高度 − 地形）がマイナスの区間だけ。しきい値ボタン（500〜2000 ft）は断面図の目安線にだけ使い、
 * 赤の判定には渡せない（判定関数にしきい値の引数がない）。
 */
const RED_CLEARANCE_BELOW_FT = 0;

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

export function classifyClearancePoint(point: RouteTerrainProfilePoint): ClearancePointClass {
  if (!point.terrainKnown || point.clearanceFt === null) {
    return 'unknown';
  }
  return point.clearanceFt < RED_CLEARANCE_BELOW_FT ? 'insufficient' : 'sufficient';
}

/** 隣接サンプル間は両端の地形の大きい方で余裕を判定（サンプル間の尾根取りこぼし軽減） */
export function clearanceInsufficientBetweenPoints(
  a: RouteTerrainProfilePoint,
  b: RouteTerrainProfilePoint,
): boolean {
  if (!a.terrainKnown || !b.terrainKnown || a.terrainFt === null || b.terrainFt === null) {
    return false;
  }
  const plannedMin = Math.min(a.plannedFt, b.plannedFt);
  const terrainMax = Math.max(a.terrainFt, b.terrainFt);
  return plannedMin - terrainMax < RED_CLEARANCE_BELOW_FT;
}

function effectiveClearanceClass(
  profile: RouteTerrainProfilePoint[],
  index: number,
): ClearancePointClass {
  const point = profile[index]!;
  const pointClass = classifyClearancePoint(point);
  if (pointClass === 'insufficient') return 'insufficient';
  const prevEdge =
    index > 0 && clearanceInsufficientBetweenPoints(profile[index - 1]!, point);
  const nextEdge =
    index < profile.length - 1 &&
    clearanceInsufficientBetweenPoints(point, profile[index + 1]!);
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
 * 差（計画高度 − 地形）がマイナスの区間を赤にする区切り。経路線・断面図・出発前チェックで同じ判定を使う。
 * 連続する同じ判定の点を描画用ポリライン区間にまとめる。隣接サンプル間は両端の地形の大きい方で判定する。
 */
export function splitRouteTerrainProfileByNegativeClearance(
  profile: RouteTerrainProfilePoint[],
): RouteClearancePolylineSegment[] {
  if (profile.length === 0) return [];
  if (profile.length === 1) {
    const only = profile[0]!;
    const klass = classifyClearancePoint(only);
    return [
      {
        insufficient: segmentInsufficientFromClass(klass),
        points: [only, only],
      },
    ];
  }

  const tagged = profile.map((p, index) => ({
    point: p,
    klass: effectiveClearanceClass(profile, index),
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
