import React, { useMemo } from 'react';
import type { FlightPlan } from '../../../../types';
import type { AirspaceDataset, AirspaceSourceId } from '../../../../utils/airspace';
import {
  buildAirspaceCheckItems,
  buildClearanceCheckItems,
  buildNotamCheckItems,
  buildWeatherCheckItems,
  findRouteAirspaceCrossings,
  preflightCategoryLabel,
  summarizePreflightChecks,
  type PreflightCheckItem,
  type PreflightCheckSeverity,
  type PreflightCheckSummary,
} from '../../briefing/preflightChecks';
import { usePreflightAviationWeather } from '../../briefing/usePreflightAviationWeather';
import { usePreflightNotamBriefing } from '../../briefing/usePreflightNotamBriefing';
import {
  useRouteClearanceCheck,
} from '../../briefing/useRouteClearanceCheck';
import type { RouteClearanceCheckState } from '../../briefing/preflightChecks';

const SEVERITY_LABEL: Record<PreflightCheckSeverity, string> = {
  problem: '問題',
  caution: '注意',
  pending: '判定中',
  unjudged: '未判定',
  ok: '判定済み',
  reference: '参考',
};

const SEVERITY_ROW_CLASS: Record<PreflightCheckSeverity, string> = {
  problem: 'border-red-400/70 bg-red-500/15 text-red-50',
  caution: 'border-gray-400/60 bg-black/20 text-gray-100',
  pending: 'border-gray-600 bg-black/20 text-gray-300',
  unjudged: 'border-gray-500 border-dashed bg-black/20 text-gray-300',
  ok: 'border-gray-700 bg-black/20 text-gray-200',
  reference: 'border-gray-700 bg-black/10 text-gray-300',
};

const SEVERITY_BADGE_CLASS: Record<PreflightCheckSeverity, string> = {
  problem: 'bg-red-500/80 text-white',
  caution: 'bg-gray-200 text-gray-900',
  pending: 'bg-gray-600 text-gray-100',
  unjudged: 'border border-dashed border-gray-400 text-gray-200',
  ok: 'bg-gray-700 text-gray-100',
  reference: 'bg-gray-800 text-gray-300',
};

export function PreflightCheckSummaryView({ summary }: { summary: PreflightCheckSummary }) {
  const undecided = summary.pendingCount > 0;
  return (
    <div data-testid="preflight-check-list">
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm" data-testid="preflight-check-counts">
        <span className={summary.problemCount > 0 ? 'font-bold text-red-300' : 'font-semibold text-gray-100'}>
          問題 {summary.problemCount}件
        </span>
        <span className="font-semibold text-gray-100">注意 {summary.cautionCount}件</span>
        {summary.pendingCount > 0 ? (
          <span className="text-gray-300" data-testid="preflight-check-pending-count">
            判定中 {summary.pendingCount}項目
          </span>
        ) : null}
        {summary.unjudgedCount > 0 ? (
          <span className="text-gray-300" data-testid="preflight-check-unjudged-count">
            未判定 {summary.unjudgedCount}項目
          </span>
        ) : null}
      </p>
      {undecided ? (
        <p className="mt-1 text-xs text-gray-400" role="status" data-testid="preflight-check-undecided">
          判定中の項目があるため、件数はまだ確定していません。
        </p>
      ) : null}
      <ul className="mt-2 space-y-1.5">
        {summary.items.map((item) => (
          <PreflightCheckRow key={item.key} item={item} />
        ))}
      </ul>
      <p className="mt-2 text-xs leading-snug text-[var(--text-muted)]">
        問題に数えているのは「計画高度が地形より低い区間」だけです。天気・NOTAM・空域は、問題・注意に分ける基準がまだないため参考として表示しています。
        余裕は経路の中心線上の点で判定しています。学習・事前検討向けの参考表示で、実運航の判断には公式の情報を使ってください。
      </p>
    </div>
  );
}

function PreflightCheckRow({ item }: { item: PreflightCheckItem }) {
  return (
    <li
      className={`min-w-0 rounded border px-2.5 py-1.5 text-xs leading-snug ${SEVERITY_ROW_CLASS[item.severity]}`}
      data-testid={`preflight-check-item-${item.severity}`}
    >
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold ${SEVERITY_BADGE_CLASS[item.severity]}`}>
          {SEVERITY_LABEL[item.severity]}
        </span>
        <span className="shrink-0 text-gray-400">{preflightCategoryLabel(item.category)}</span>
        <span className="min-w-0 break-words">{item.title}</span>
        {item.place ? <span className="ml-auto shrink-0 text-gray-400">{item.place}</span> : null}
      </div>
      {item.detail ? <p className="mt-0.5 break-words text-gray-300">{item.detail}</p> : null}
    </li>
  );
}

type PreflightCheckListProps = {
  flightPlan: FlightPlan;
  /** 余裕判定用（3D と同じ安定化済みの計画。ルート未設定なら null） */
  clearancePlan: FlightPlan | null;
  /** 親で useRouteClearanceCheck 済みのとき渡す（二重取得を避ける） */
  clearanceState?: RouteClearanceCheckState;
  airspaceDatasets: { id: string; data: AirspaceDataset | null }[];
};

const AIRSPACE_IDS: AirspaceSourceId[] = ['ACC_Sector_High', 'ACC_Sector_Low', 'RAPCON'];

/** 出発前チェック（先行版）：余裕・出発/到着の METAR 分類・NOTAM 件数・空域を1行1件で並べる */
export const PreflightCheckList: React.FC<PreflightCheckListProps> = ({
  flightPlan,
  clearancePlan,
  clearanceState,
  airspaceDatasets,
}) => {
  const internalClearance = useRouteClearanceCheck(clearancePlan, clearanceState === undefined);
  const clearance = clearanceState ?? internalClearance;
  const weather = usePreflightAviationWeather(flightPlan);
  const notam = usePreflightNotamBriefing(flightPlan);

  const typedDatasets = useMemo(
    () =>
      airspaceDatasets
        .filter((d): d is { id: AirspaceSourceId; data: AirspaceDataset | null } =>
          AIRSPACE_IDS.includes(d.id as AirspaceSourceId),
        ),
    [airspaceDatasets],
  );
  const datasetsLoaded = typedDatasets.length > 0 && typedDatasets.every((d) => d.data !== null);
  const crossings = useMemo(
    () => (clearancePlan && datasetsLoaded ? findRouteAirspaceCrossings(clearancePlan, typedDatasets) : []),
    [clearancePlan, datasetsLoaded, typedDatasets],
  );

  const summary = useMemo(() => {
    const items: PreflightCheckItem[] = [
      ...buildClearanceCheckItems(clearance),
      ...buildWeatherCheckItems(weather.snapshots),
      ...buildNotamCheckItems(notam.snapshots),
      ...buildAirspaceCheckItems({ datasetsLoaded, routeReady: clearancePlan !== null, crossings }),
    ];
    if (weather.targets.length === 0) {
      items.push({
        key: 'weather-no-target',
        category: 'weather',
        severity: 'unjudged',
        title: '未判定：出発地・到着地（ICAO）を設定すると取得します',
      });
    }
    if (notam.targets.length === 0) {
      items.push({
        key: 'notam-no-target',
        category: 'notam',
        severity: 'unjudged',
        title: '未判定：出発地・到着地（ICAO）を設定すると取得します',
      });
    }
    return summarizePreflightChecks(items);
  }, [clearance, weather.snapshots, weather.targets.length, notam.snapshots, notam.targets.length, datasetsLoaded, clearancePlan, crossings]);

  return <PreflightCheckSummaryView summary={summary} />;
};
