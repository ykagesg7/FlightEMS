import type { Feature } from 'geojson';
import type { FlightPlan } from '../../../types';
import {
  altitudeRangeContains,
  findAirspaceHitsAtPoint,
  type AirspaceDataset,
  type AirspaceSourceId,
} from '../../../utils/airspace';
import type { RouteClearanceTerrainStatus } from '../components/flight/flightViewer3d/routeClearanceProfileStatus';
import { countTerrainKnownPoints } from '../components/flight/flightViewer3d/routeClearanceProfileStatus';
import { splitRouteTerrainProfileByNegativeClearance } from '../components/flight/flightViewer3d/routeClearanceSegments';
import { formatClearanceFeet } from '../components/flight/flightViewer3d/routeClearanceSummary';
import {
  samplePlannedRoutePath,
  type RouteTerrainProfilePoint,
} from '../components/flight/flightViewer3d/routeTerrainProfile';
import { ROUTE_CLEARANCE_SAMPLE_NM } from '../components/flight/flightViewer3d/routeClearanceProfileLoad';
import type { AirportWeatherSnapshot } from './preflightAviationWeather';
import { roleLabelJa, type AirportNotamBriefingSnapshot } from './preflightNotamBriefing';

/**
 * 出発前チェックの1行の種類。
 * - problem / caution：件数に数える（既存コードにある基準で決まるものだけ）
 * - ok：判定済みで問題も注意もない
 * - reference：分け方の基準がまだ無いので、件数に数えず参考として出す
 * - pending：判定中（件数が確定していない）
 * - unjudged：取れなかった・入力が足りないので判定していない（0件と混同しない）
 */
export type PreflightCheckSeverity = 'problem' | 'caution' | 'ok' | 'reference' | 'pending' | 'unjudged';

export type PreflightCheckCategory = 'clearance' | 'weather' | 'notam' | 'airspace';

export type PreflightCheckItem = {
  key: string;
  category: PreflightCheckCategory;
  severity: PreflightCheckSeverity;
  /** 1行目（短く） */
  title: string;
  /** 場所の札（空港・距離など） */
  place?: string;
  detail?: string;
};

export type PreflightCheckSummary = {
  problemCount: number;
  cautionCount: number;
  pendingCount: number;
  unjudgedCount: number;
  /** 問題 → 注意 → 判定中 → 未判定 → 判定済み → 参考 の順 */
  items: PreflightCheckItem[];
};

export type RouteClearanceCheckState = {
  status: RouteClearanceTerrainStatus;
  profile: RouteTerrainProfilePoint[] | null;
};

const SEVERITY_ORDER: Record<PreflightCheckSeverity, number> = {
  problem: 0,
  caution: 1,
  pending: 2,
  unjudged: 3,
  ok: 4,
  reference: 5,
};

const CATEGORY_LABEL: Record<PreflightCheckCategory, string> = {
  clearance: '地形との余裕',
  weather: '天気（METAR）',
  notam: 'NOTAM',
  airspace: '空域',
};

export function preflightCategoryLabel(category: PreflightCheckCategory): string {
  return CATEGORY_LABEL[category];
}

/**
 * 余裕：問題＝差（計画高度 − 地形）がマイナスの区間がある（経路線の赤と同じ判定）。
 * 「注意」（少ない）の境目は上様の決めがまだなので、作らない。
 */
export function buildClearanceCheckItems(state: RouteClearanceCheckState): PreflightCheckItem[] {
  const { status, profile } = state;
  if (status === 'idle') {
    return [
      {
        key: 'clearance-idle',
        category: 'clearance',
        severity: 'unjudged',
        title: '未判定：出発地・到着地（または経由地2点以上）と NavLog が揃うと判定します',
      },
    ];
  }
  if (status === 'loading') {
    return [
      {
        key: 'clearance-loading',
        category: 'clearance',
        severity: 'pending',
        title: '判定中：経路の地形データを取得しています',
      },
    ];
  }
  if (status === 'unavailable' || !profile?.length) {
    return [
      {
        key: 'clearance-unavailable',
        category: 'clearance',
        severity: 'unjudged',
        title: '未判定：地形データを取得できませんでした',
      },
    ];
  }

  const items: PreflightCheckItem[] = [];
  const negativeRuns = splitRouteTerrainProfileByNegativeClearance(profile).filter((s) => s.insufficient);
  if (negativeRuns.length > 0) {
    let minDiff: number | null = null;
    for (const p of profile) {
      if (p.terrainKnown && p.clearanceFt !== null && (minDiff === null || p.clearanceFt < minDiff)) {
        minDiff = p.clearanceFt;
      }
    }
    const first = negativeRuns[0]!.points[0]!;
    const lastRun = negativeRuns[negativeRuns.length - 1]!;
    const last = lastRun.points[lastRun.points.length - 1]!;
    items.push({
      key: 'clearance-negative',
      category: 'clearance',
      severity: 'problem',
      title: '計画高度が地形より低い区間があります',
      place: `出発から ${first.distanceNm.toFixed(1)}〜${last.distanceNm.toFixed(1)} nm`,
      detail:
        minDiff !== null && minDiff < 0
          ? `いちばん小さい差（計画高度 − 地形）：${formatClearanceFeet(minDiff)} ft`
          : undefined,
    });
  } else {
    items.push({
      key: 'clearance-ok',
      category: 'clearance',
      severity: 'ok',
      title:
        status === 'partial'
          ? '取得できた区間では、計画高度が地形より低い区間はありません'
          : '計画高度が地形より低い区間はありません',
    });
  }
  if (status === 'partial') {
    const { knownCount, totalCount } = countTerrainKnownPoints(profile);
    items.push({
      key: 'clearance-partial',
      category: 'clearance',
      severity: 'unjudged',
      title: `一部未判定：地形を取得できなかった区間があります（${knownCount}/${totalCount} 地点で取得）`,
    });
  }
  return items;
}

/** 天気：既存の METAR 分類を出す。問題・注意への分け方の基準はまだ無いので参考にする */
export function buildWeatherCheckItems(snapshots: AirportWeatherSnapshot[]): PreflightCheckItem[] {
  return snapshots.map((snap) => {
    const place = `${roleLabelJa(snap.role)} ${snap.icao}`;
    const key = `weather-${snap.role}-${snap.icao}`;
    if (snap.loading) {
      return { key, category: 'weather', severity: 'pending', title: '判定中：METAR を取得しています', place };
    }
    if (snap.error) {
      return { key, category: 'weather', severity: 'unjudged', title: '未判定：METAR を取得できませんでした', place };
    }
    if (!snap.fltCat) {
      return { key, category: 'weather', severity: 'unjudged', title: '未判定：METAR の分類がありません', place };
    }
    return {
      key,
      category: 'weather',
      severity: 'reference',
      title: `分類：${snap.fltCat}`,
      place,
    };
  });
}

/** NOTAM：件数を出す。問題・注意への分け方の基準はまだ無いので参考にする */
export function buildNotamCheckItems(snapshots: AirportNotamBriefingSnapshot[]): PreflightCheckItem[] {
  return snapshots.map((snap) => {
    const place = `${roleLabelJa(snap.role)} ${snap.icao}`;
    const key = `notam-${snap.role}-${snap.icao}`;
    if (snap.loading) {
      return { key, category: 'notam', severity: 'pending', title: '判定中：NOTAM を取得しています', place };
    }
    if (snap.error) {
      return { key, category: 'notam', severity: 'unjudged', title: '未判定：NOTAM を取得できませんでした', place };
    }
    return {
      key,
      category: 'notam',
      severity: 'reference',
      title: `有効 ${snap.currentCount} 件・予定 ${snap.futureCount} 件`,
      place,
    };
  });
}

export type RouteAirspaceCrossing = {
  sourceId: AirspaceSourceId;
  name: string;
  /** 最初に入る地点の、出発からの距離（nm） */
  firstDistanceNm: number;
  /** 空域データに高度帯（Floor / Ceiling）の記載がない */
  bandUnknown: boolean;
};

function airspaceName(sourceId: AirspaceSourceId, feature: Feature): string {
  const props = (feature.properties ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
  if (sourceId === 'RAPCON') return `RAPCON ${str(props.Area_ID) ?? str(props.name) ?? ''}`.trim();
  const callsign = str(props.Callsign);
  const id = str(props.ID) ?? str(props.Area_ID);
  return ['ACC', callsign, id].filter(Boolean).join(' ');
}

/**
 * 経路の点（余裕判定と同じ 0.5 nm 間隔）を既存の空域データに当て、計画高度が高度帯に入る空域を経路順に返す。
 * 高度帯の記載がない区域（RAPCON の多く）は、高度で除かず「記載なし」として返す。
 */
export function findRouteAirspaceCrossings(
  plan: FlightPlan,
  datasets: { id: AirspaceSourceId; data: AirspaceDataset | null }[],
): RouteAirspaceCrossing[] {
  const samples = samplePlannedRoutePath(plan, ROUTE_CLEARANCE_SAMPLE_NM, false) ?? [];
  const seen = new Map<string, RouteAirspaceCrossing>();
  for (const s of samples) {
    const hits = findAirspaceHitsAtPoint([s.lon, s.lat], datasets);
    for (const hit of hits) {
      const props = (hit.feature.properties ?? {}) as Record<string, unknown>;
      const floor = String(props.Floor ?? '').trim();
      const ceiling = String(props.Ceiling ?? '').trim();
      const bandUnknown = !floor && !ceiling;
      if (!bandUnknown && !altitudeRangeContains(floor, ceiling, s.plannedFt)) continue;
      const name = airspaceName(hit.sourceId, hit.feature);
      const key = `${hit.sourceId}:${name}`;
      if (!seen.has(key)) seen.set(key, { sourceId: hit.sourceId, name, firstDistanceNm: s.distanceNm, bandUnknown });
    }
  }
  return [...seen.values()].sort((a, b) => a.firstDistanceNm - b.firstDistanceNm);
}

/** 空域：通る空域を出す。問題・注意への分け方の基準はまだ無いので参考にする */
export function buildAirspaceCheckItems(input: {
  datasetsLoaded: boolean;
  routeReady: boolean;
  crossings: RouteAirspaceCrossing[];
}): PreflightCheckItem[] {
  if (!input.routeReady) {
    return [{ key: 'airspace-idle', category: 'airspace', severity: 'unjudged', title: '未判定：ルートが未設定です' }];
  }
  if (!input.datasetsLoaded) {
    return [{ key: 'airspace-loading', category: 'airspace', severity: 'pending', title: '判定中：空域データを読み込んでいます' }];
  }
  if (input.crossings.length === 0) {
    return [
      {
        key: 'airspace-none',
        category: 'airspace',
        severity: 'reference',
        title: '計画高度で通る ACC・RAPCON の区域は、空域データ上ありません',
      },
    ];
  }
  return input.crossings.map((c) => ({
    key: `airspace-${c.sourceId}-${c.name}`,
    category: 'airspace' as const,
    severity: 'reference' as const,
    title: c.bandUnknown ? `${c.name} の区域を通ります（高度帯の記載なし）` : `${c.name} を通ります`,
    place: `出発から ${c.firstDistanceNm.toFixed(1)} nm`,
  }));
}

export function summarizePreflightChecks(items: PreflightCheckItem[]): PreflightCheckSummary {
  const sorted = items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => SEVERITY_ORDER[a.item.severity] - SEVERITY_ORDER[b.item.severity] || a.index - b.index)
    .map((x) => x.item);
  const count = (s: PreflightCheckSeverity) => items.filter((i) => i.severity === s).length;
  return {
    problemCount: count('problem'),
    cautionCount: count('caution'),
    pendingCount: count('pending'),
    unjudgedCount: count('unjudged'),
    items: sorted,
  };
}
