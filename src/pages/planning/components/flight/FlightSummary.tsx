import React from 'react';
import { FlightPlan, RouteSegment, SegmentOverride } from '../../../../types/index';
import { formatBearing } from '../../../../utils/format';
import type { PlanningPanelLayout } from '../../planningPanelLayout';
import { RouteProfilePanel } from '../profile/RouteProfilePanel';
import { resolveNavPointLabel } from '../../utils/waypointDisplayName';
import { casOverridePatch } from '../../nav/computeNavLog';

interface FlightSummaryProps {
  layout?: PlanningPanelLayout;
  flightPlan: FlightPlan;
  fuelBelowReserve?: boolean;
  aboveServiceCeiling?: boolean;
  aboveMaxFuel?: boolean;
  onSegmentOverrideChange?: (from: string, to: string, patch: Partial<SegmentOverride>) => void;
  onOpenAirspace3d?: () => void;
  onPreloadAirspace3d?: () => void;
  /** 3D カードを開き地形余裕判定へスクロール */
  onOpenTerrainClearanceIn3d?: () => void;
}

function overrideEndpoints(segment: RouteSegment): [string, string] {
  const key = segment.overrideKey ?? `${segment.from}->${segment.to}`;
  const sep = key.indexOf('->');
  if (sep < 0) return [segment.from, segment.to];
  return [key.slice(0, sep), key.slice(sep + 2) || segment.to];
}

const navLogInputClass =
  'w-16 bg-whiskyPapa-black-dark border border-whiskyPapa-yellow/20 text-white text-right rounded px-1 py-0.5 focus:outline-none focus:ring-2 focus:ring-whiskyPapa-yellow';
const navLogReadOnlyClass = 'cursor-default border-transparent bg-transparent text-gray-300 focus:ring-0';

/**
 * NavLog の数値欄（CAS・高度）。入力中の文字列を下書きとして持ち、正しい数値になったときだけ上書きを保存する。
 * 空にしたときはその上書きを消し、既定値を placeholder で薄く見せる（入力中に元の値へ戻さない）。
 * CAS の上書きは行（上昇・巡航・降下）ごと。ある行で打った値は、同じ区間のほかの行には効かない。
 * 高度の上書きは区間ごと。その区間の上昇・巡航・降下の行すべてが同じ目標高度を指す。
 * フォーカスが外れたときに下書きを捨て、計算結果の値を表示する。
 * minValue: 保存してよい最小値（CAS は 1、高度は 0）。
 */
const NavLogNumberInput: React.FC<{
  value: number;
  readOnly: boolean;
  minValue: number;
  onCommit: (value: number | undefined) => void;
}> = ({ value, readOnly, minValue, onCommit }) => {
  const [draft, setDraft] = React.useState<string | null>(null);
  const computed = Number.isFinite(value) ? String(value) : '';
  const shown = draft !== null ? draft : computed;
  return (
    <input
      type="text"
      inputMode="numeric"
      readOnly={readOnly}
      aria-readonly={readOnly || undefined}
      value={shown}
      placeholder={draft === '' ? computed : undefined}
      onChange={(e) => {
        if (readOnly) return;
        const raw = e.target.value;
        setDraft(raw);
        const trimmed = raw.trim();
        if (trimmed === '') {
          onCommit(undefined);
          return;
        }
        if (/^\d+$/.test(trimmed)) {
          const n = parseInt(trimmed, 10);
          if (n >= minValue) onCommit(n);
        }
      }}
      onBlur={() => setDraft(null)}
      className={`${navLogInputClass} ${readOnly ? navLogReadOnlyClass : ''}`}
    />
  );
};

/** 上昇・降下の行に、その行の実際の高度の動き（開始→終了 ft）を小さく添える。巡航の行は何も出さない */
function climbDescentAltitudeNote(segment: RouteSegment): React.ReactNode {
  const { startAltitudeFt: a, endAltitudeFt: b } = segment;
  if (segment.phase === 'cruise' || a == null || b == null || !Number.isFinite(a) || !Number.isFinite(b)) return null;
  if (Math.round(a) === Math.round(b)) return null;
  return <div className="text-xs opacity-70">{`${Math.round(a)}→${Math.round(b)}`}</div>;
}

export const FlightSummary: React.FC<FlightSummaryProps> = ({
  layout = 'full',
  flightPlan,
  fuelBelowReserve = false,
  aboveServiceCeiling = false,
  aboveMaxFuel = false,
  onSegmentOverrideChange,
  onOpenAirspace3d,
  onPreloadAirspace3d,
  onOpenTerrainClearanceIn3d,
}) => {
  const isSplitLayout = layout === 'split';
  const [view, setView] = React.useState<'log' | 'profile'>('log');
  const segments = flightPlan.routeSegments ?? [];
  // ブリーフィングモードでは PlanningTab が onSegmentOverrideChange を渡さない＝閲覧専用
  // （このコンポーネントの利用箇所は PlanningTab の NavLog カードだけ）
  const readOnly = onSegmentOverrideChange == null;

  return (
    <div>
      <div className={isSplitLayout ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'grid grid-cols-2 gap-3'}>
        <div className="p-2 md:p-3 rounded-md border border-whiskyPapa-yellow/20">
          <div className="text-xs text-gray-300">合計距離</div>
          <div className="text-sm md:text-base font-medium text-white">
            {flightPlan.totalDistance ? `${flightPlan.totalDistance.toFixed(1)} nm` : '--'}
          </div>
        </div>
        <div className="p-2 md:p-3 rounded-md border border-whiskyPapa-yellow/20">
          <div className="text-xs text-gray-300">予想飛行時間</div>
          <div className="text-sm md:text-base font-medium text-white">{flightPlan.ete || '--:--'}</div>
        </div>
        <div className="p-2 md:p-3 rounded-md border border-whiskyPapa-yellow/20">
          <div className="text-xs text-gray-300">出発時刻 (JST)</div>
          <div className="text-sm md:text-base font-medium text-white">{flightPlan.departureTime || '--:--'}</div>
        </div>
        <div className="p-2 md:p-3 rounded-md border border-whiskyPapa-yellow/20">
          <div className="text-xs text-gray-300">到着予定時刻 (JST)</div>
          <div className="text-sm md:text-base font-medium text-white">{flightPlan.eta || '--:--'}</div>
        </div>
      </div>

      {fuelBelowReserve ? (
        <p className="mt-3 rounded border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-xs text-amber-100">
          残燃料が予備＋代替を下回っています。燃料計画を見直してください（教育用表示）。
        </p>
      ) : null}

      {aboveServiceCeiling ? (
        <p className="mt-3 rounded border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-xs text-amber-100">
          巡航高度が機体の実用上昇限度を超えています（教育用表示）。
        </p>
      ) : null}

      {aboveMaxFuel ? (
        <p className="mt-3 rounded border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-xs text-amber-100">
          初期燃料が最大搭載量を超えています（教育用表示）。
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setView('log')}
          className={`min-h-[44px] rounded border px-3 py-1.5 text-xs ${
            view === 'log'
              ? 'border-whiskyPapa-yellow/60 text-whiskyPapa-yellow'
              : 'border-whiskyPapa-yellow/20 text-gray-300'
          }`}
        >
          航法ログ（NavLog）
        </button>
        <button
          type="button"
          onClick={() => setView('profile')}
          className={`min-h-[44px] rounded border px-3 py-1.5 text-xs ${
            view === 'profile'
              ? 'border-whiskyPapa-yellow/60 text-whiskyPapa-yellow'
              : 'border-whiskyPapa-yellow/20 text-gray-300'
          }`}
        >
          高度プロファイル（Route Profile）
        </button>
        {onOpenAirspace3d ? (
          <button
            type="button"
            data-testid="planning-open-airspace3d"
            onMouseEnter={onPreloadAirspace3d}
            onFocus={onPreloadAirspace3d}
            onClick={onOpenAirspace3d}
            className="ml-auto min-h-[44px] text-xs text-brand-primary underline-offset-2 hover:underline"
          >
            3D空域エクスプローラ
          </button>
        ) : null}
      </div>

      {view === 'profile' ? (
        <div className="mt-3">
          <RouteProfilePanel
            flightPlan={flightPlan}
            embedded
            onOpenTerrainClearanceIn3d={onOpenTerrainClearanceIn3d}
          />
        </div>
      ) : segments.length > 0 ? (
        <div className="mt-3 overflow-x-auto">
          <table className="min-w-full divide-y border-whiskyPapa-yellow/20 text-xs md:text-sm">
            <thead className="bg-whiskyPapa-black-dark">
              <tr>
                <th className="px-2 py-1 text-left text-xs font-medium text-white uppercase">From</th>
                <th className="px-2 py-1 text-left text-xs font-medium text-white uppercase">To</th>
                <th className="px-2 py-1 text-left text-xs font-medium text-white uppercase">相</th>
                <th className="px-2 py-1 text-right text-xs font-medium text-white uppercase">CAS</th>
                <th className="px-2 py-1 text-right text-xs font-medium text-white uppercase">MC</th>
                <th className="px-2 py-1 text-right text-xs font-medium text-white uppercase">MH</th>
                <th className="px-2 py-1 text-right text-xs font-medium text-white uppercase">高度</th>
                <th className="px-2 py-1 text-right text-xs font-medium text-white uppercase">距離</th>
                <th className="px-2 py-1 text-right text-xs font-medium text-white uppercase">ETA</th>
                <th className="px-2 py-1 text-right text-xs font-medium text-white uppercase">Fuel</th>
                <th className="px-2 py-1 text-left text-xs font-medium text-white uppercase">Freq</th>
              </tr>
            </thead>
            <tbody className="divide-y border-whiskyPapa-yellow/20">
              {segments.map((segment: RouteSegment, index: number) => (
                <tr key={`${segment.from}-${segment.to}-${index}`}>
                  <td className="px-2 py-1 text-white">{resolveNavPointLabel(flightPlan, segment.from)}</td>
                  <td className="px-2 py-1 text-white">{resolveNavPointLabel(flightPlan, segment.to)}</td>
                  <td className="px-2 py-1 text-gray-300">{segment.phase ?? 'cruise'}</td>
                  <td className="px-2 py-1 text-white text-right">
                    <NavLogNumberInput
                      value={segment.speed}
                      readOnly={readOnly}
                      minValue={1}
                      onCommit={(casKt) => {
                        const [from, to] = overrideEndpoints(segment);
                        onSegmentOverrideChange?.(from, to, casOverridePatch(segment.phase ?? 'cruise', casKt));
                      }}
                    />
                    <span className="ml-1">kt</span>
                  </td>
                  <td className="px-2 py-1 text-white text-right">{formatBearing(segment.bearing)}°</td>
                  <td className="px-2 py-1 text-white text-right">
                    {segment.magneticHeadingDeg != null ? `${formatBearing(segment.magneticHeadingDeg)}°` : '--'}
                    {segment.windUnsolvable ? <span className="ml-1 text-amber-300">!</span> : null}
                  </td>
                  <td className="px-2 py-1 text-white text-right">
                    <NavLogNumberInput
                      value={segment.targetAltitudeFt ?? segment.altitude}
                      readOnly={readOnly}
                      minValue={0}
                      onCommit={(altitudeFt) => {
                        const [from, to] = overrideEndpoints(segment);
                        onSegmentOverrideChange?.(from, to, { altitudeFt });
                      }}
                    />
                    <span className="ml-1">ft</span>
                    {climbDescentAltitudeNote(segment)}
                  </td>
                  <td className="px-2 py-1 text-white text-right">{segment.distance?.toFixed(1)} nm</td>
                  <td className="px-2 py-1 text-white text-right">
                    <div>{segment.eta || '--:--'}</div>
                    <div className="text-xs opacity-70">{segment.duration || '--:--'}</div>
                  </td>
                  <td className="px-2 py-1 text-white text-right">
                    <div>{Number.isFinite(segment.fuelUsedLb) ? `${segment.fuelUsedLb?.toFixed(0)} lb` : '--'}</div>
                    <div className="text-xs opacity-70">
                      {Number.isFinite(segment.fuelRemainingLb)
                        ? `${((segment.fuelRemainingLb as number) / 1000).toFixed(1)} k`
                        : '--'}
                    </div>
                  </td>
                  <td className="px-2 py-1 text-white text-left">{segment.frequency || '--'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-3 text-sm text-gray-400">出発地・到着地を設定すると NavLog を生成します。</p>
      )}
    </div>
  );
};

export default React.memo(FlightSummary);
