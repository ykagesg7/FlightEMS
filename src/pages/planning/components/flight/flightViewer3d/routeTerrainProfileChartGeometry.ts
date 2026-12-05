import { splitRouteTerrainProfileByNegativeClearance } from './routeClearanceSegments';
import type { RouteTerrainProfilePoint } from './routeTerrainProfile';

/** 断面図の SVG 座標系（viewBox）。幅に合わせて縦横比を保って縮む */
export const TERRAIN_PROFILE_CHART_VIEWBOX = {
  width: 600,
  height: 190,
  padLeft: 64,
  padRight: 12,
  padTop: 12,
  padBottom: 32,
} as const;

export type ChartPoint = { x: number; y: number };

export type TerrainProfileChartLine = {
  /** 差（計画高度 − 地形）がマイナスの区間なら真 */
  negative: boolean;
  points: ChartPoint[];
};

export type TerrainProfileChartGeometry = {
  /** 横軸の最大（nm） */
  totalDistanceNm: number;
  /** 縦軸の上端（ft） */
  yTopFt: number;
  /** 縦軸の下端（ft） */
  yBottomFt: number;
  /** 縦軸の目盛り（ft）と y 座標 */
  yTicks: { ft: number; y: number }[];
  /** 地形が取れた点が続く区間ごとの塗り（SVG path の d） */
  terrainAreas: string[];
  /** 地形が取れていない区間（x の範囲）。0 ft と混同しないよう隙間として描く */
  unknownSpans: { x0: number; x1: number }[];
  /** 計画高度の線（赤＝差がマイナスの区間） */
  plannedLines: TerrainProfileChartLine[];
  /** 差がマイナスの区間（x の範囲）。細い画面でも赤が分かるよう帯で塗る */
  negativeSpans: { x0: number; x1: number }[];
  /** 地形＋しきい値の目安線（地形が取れた区間ごと） */
  thresholdLines: ChartPoint[][];
  /** 地形の最高点の印 */
  maxTerrainMarker: ChartPoint | null;
};

const TICK_STEPS_FT = [500, 1000, 2000, 2500, 5000, 10000];

function pickTickStep(rangeFt: number): number {
  for (const step of TICK_STEPS_FT) {
    if (rangeFt / step <= 5) return step;
  }
  return TICK_STEPS_FT[TICK_STEPS_FT.length - 1]!;
}

function isKnown(p: RouteTerrainProfilePoint): p is RouteTerrainProfilePoint & { terrainFt: number } {
  return p.terrainKnown && p.terrainFt !== null && Number.isFinite(p.terrainFt);
}

/**
 * 余裕判定の点列から断面図の図形を作る（純粋関数）。
 * 赤の判定は経路線と同じ splitRouteTerrainProfileByNegativeClearance を使う。
 */
export function buildTerrainProfileChartGeometry(
  profile: RouteTerrainProfilePoint[],
  thresholdFt: number | null,
): TerrainProfileChartGeometry | null {
  if (profile.length < 2) return null;
  const vb = TERRAIN_PROFILE_CHART_VIEWBOX;
  const plotW = vb.width - vb.padLeft - vb.padRight;
  const plotH = vb.height - vb.padTop - vb.padBottom;

  const firstNm = profile[0]!.distanceNm;
  const lastNm = profile[profile.length - 1]!.distanceNm;
  const totalDistanceNm = Math.max(lastNm - firstNm, 0);
  if (!(totalDistanceNm > 0)) return null;

  let highFt = 0;
  let lowFt = 0;
  for (const p of profile) {
    highFt = Math.max(highFt, p.plannedFt);
    lowFt = Math.min(lowFt, p.plannedFt);
    if (isKnown(p)) {
      highFt = Math.max(highFt, p.terrainFt + (thresholdFt ?? 0));
      lowFt = Math.min(lowFt, p.terrainFt);
    }
  }
  const step = pickTickStep(Math.max(highFt - lowFt, 1));
  const yTopFt = Math.ceil((highFt + 1) / step) * step;
  const yBottomFt = Math.floor(lowFt / step) * step;
  const span = yTopFt - yBottomFt;

  const xOf = (nm: number) => vb.padLeft + ((nm - firstNm) / totalDistanceNm) * plotW;
  const yOf = (ft: number) => vb.padTop + (1 - (ft - yBottomFt) / span) * plotH;
  const baseY = yOf(yBottomFt);
  const round = (v: number) => Math.round(v * 10) / 10;

  const yTicks: { ft: number; y: number }[] = [];
  for (let ft = yBottomFt; ft <= yTopFt; ft += step) {
    yTicks.push({ ft, y: round(yOf(ft)) });
  }

  const terrainAreas: string[] = [];
  const thresholdLines: ChartPoint[][] = [];
  const unknownSpans: { x0: number; x1: number }[] = [];
  let run: (RouteTerrainProfilePoint & { terrainFt: number })[] = [];
  const flushRun = () => {
    if (run.length >= 2) {
      const top = run.map((p) => `L${round(xOf(p.distanceNm))},${round(yOf(p.terrainFt))}`).join(' ');
      const x0 = round(xOf(run[0]!.distanceNm));
      const x1 = round(xOf(run[run.length - 1]!.distanceNm));
      terrainAreas.push(`M${x0},${round(baseY)} ${top} L${x1},${round(baseY)} Z`);
      if (thresholdFt !== null) {
        thresholdLines.push(
          run.map((p) => ({ x: round(xOf(p.distanceNm)), y: round(yOf(p.terrainFt + thresholdFt)) })),
        );
      }
    }
    run = [];
  };
  profile.forEach((p, i) => {
    if (isKnown(p)) {
      run.push(p);
      return;
    }
    flushRun();
    const prev = profile[i - 1];
    const next = profile[i + 1];
    const x0 = round(xOf(prev ? prev.distanceNm : p.distanceNm));
    const x1 = round(xOf(next ? next.distanceNm : p.distanceNm));
    const last = unknownSpans[unknownSpans.length - 1];
    if (last && x0 <= last.x1) {
      last.x1 = Math.max(last.x1, x1);
    } else {
      unknownSpans.push({ x0, x1 });
    }
  });
  flushRun();

  const segments = splitRouteTerrainProfileByNegativeClearance(profile);
  const plannedLines: TerrainProfileChartLine[] = [];
  segments.forEach((seg, index) => {
    const pts = seg.points.map((p) => ({ x: round(xOf(p.distanceNm)), y: round(yOf(p.plannedFt)) }));
    const prevSeg = segments[index - 1];
    if (prevSeg) {
      const joint = prevSeg.points[prevSeg.points.length - 1]!;
      pts.unshift({ x: round(xOf(joint.distanceNm)), y: round(yOf(joint.plannedFt)) });
    }
    plannedLines.push({ negative: seg.insufficient, points: pts });
  });

  const negativeSpans = plannedLines
    .filter((l) => l.negative && l.points.length > 0)
    .map((l) => {
      const xs = l.points.map((p) => p.x);
      return { x0: Math.min(...xs), x1: Math.max(...xs) };
    });

  let maxPoint: (RouteTerrainProfilePoint & { terrainFt: number }) | null = null;
  for (const p of profile) {
    if (isKnown(p) && (!maxPoint || p.terrainFt > maxPoint.terrainFt)) maxPoint = p;
  }

  return {
    totalDistanceNm,
    yTopFt,
    yBottomFt,
    yTicks,
    terrainAreas,
    unknownSpans,
    plannedLines,
    negativeSpans,
    thresholdLines,
    maxTerrainMarker: maxPoint
      ? { x: round(xOf(maxPoint.distanceNm)), y: round(yOf(maxPoint.terrainFt)) }
      : null,
  };
}

export function chartPointsAttr(points: ChartPoint[]): string {
  return points.map((p) => `${p.x},${p.y}`).join(' ');
}
