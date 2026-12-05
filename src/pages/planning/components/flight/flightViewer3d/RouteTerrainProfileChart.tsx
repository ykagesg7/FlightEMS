import React, { useMemo } from 'react';
import { ROUTE_LOW_CLEARANCE_CSS } from './routeClearanceRouteGraphics';
import { formatClearanceFeet } from './routeClearanceSummary';
import type { RouteTerrainProfilePoint } from './routeTerrainProfile';
import {
  TERRAIN_PROFILE_CHART_VIEWBOX as VB,
  buildTerrainProfileChartGeometry,
  chartPointsAttr,
} from './routeTerrainProfileChartGeometry';

/** 経路線（3D）の通常色と同じマゼンタ */
const PLANNED_LINE_CSS = '#FF00FF';

export type RouteTerrainProfileChartProps = {
  profile: RouteTerrainProfilePoint[];
  /** しきい値ボタンの値。地形＋しきい値の目安線（点線）にだけ使う */
  thresholdFt: number | null;
};

/**
 * 経路の地形断面図（SVG・依存追加なし）。横軸＝出発からの距離、縦軸＝高度。
 * viewBox で幅に合わせて縮むので、390 幅でも横スクロールしない。
 * 固定配置にせず通常の流れに置くので、画面下の固定ボタンに隠れたままにならない。
 */
export const RouteTerrainProfileChart: React.FC<RouteTerrainProfileChartProps> = ({
  profile,
  thresholdFt,
}) => {
  const geometry = useMemo(
    () => buildTerrainProfileChartGeometry(profile, thresholdFt),
    [profile, thresholdFt],
  );
  if (!geometry) return null;

  const plotRight = VB.width - VB.padRight;
  const plotBottom = VB.height - VB.padBottom;
  const hasNegative = geometry.plannedLines.some((l) => l.negative);
  const hasUnknown = geometry.unknownSpans.length > 0;

  return (
    <figure className="mt-2 min-w-0" data-testid="route-terrain-profile-chart">
      <svg
        viewBox={`0 0 ${VB.width} ${VB.height}`}
        className="block h-auto w-full max-w-full"
        role="img"
        aria-label={`経路の地形断面図（全長 ${geometry.totalDistanceNm.toFixed(1)} nm）`}
      >
        <defs>
          <pattern id="route-terrain-unknown-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" stroke="#9ca3af" strokeWidth="2" strokeOpacity="0.45" />
          </pattern>
        </defs>
        {geometry.yTicks.map((t) => (
          <g key={t.ft}>
            <line x1={VB.padLeft} x2={plotRight} y1={t.y} y2={t.y} stroke="#4b5563" strokeWidth="1" strokeOpacity="0.5" />
            <text x={VB.padLeft - 6} y={t.y + 6} textAnchor="end" fontSize="17" fill="#9ca3af">
              {formatClearanceFeet(t.ft)}
            </text>
          </g>
        ))}
        {geometry.unknownSpans.map((s, i) => (
          <rect
            key={`unknown-${i}`}
            data-testid="route-terrain-profile-unknown"
            x={s.x0}
            y={VB.padTop}
            width={Math.max(s.x1 - s.x0, 1)}
            height={plotBottom - VB.padTop}
            fill="url(#route-terrain-unknown-hatch)"
          />
        ))}
        {geometry.negativeSpans.map((s, i) => (
          <rect
            key={`negative-${i}`}
            data-testid="route-terrain-profile-negative-band"
            x={s.x0}
            y={VB.padTop}
            width={Math.max(s.x1 - s.x0, 2)}
            height={plotBottom - VB.padTop}
            fill={ROUTE_LOW_CLEARANCE_CSS}
            fillOpacity="0.2"
          />
        ))}
        {geometry.terrainAreas.map((d, i) => (
          <path key={`terrain-${i}`} d={d} fill="#8b7355" fillOpacity="0.55" stroke="#c4a77d" strokeWidth="1" />
        ))}
        {geometry.thresholdLines.map((pts, i) => (
          <polyline
            key={`threshold-${i}`}
            data-testid="route-terrain-profile-threshold"
            points={chartPointsAttr(pts)}
            fill="none"
            stroke="#d1d5db"
            strokeWidth="1.5"
            strokeDasharray="5 4"
            strokeOpacity="0.7"
          />
        ))}
        {geometry.plannedLines.map((line, i) => (
          <polyline
            key={`planned-${i}`}
            data-testid={line.negative ? 'route-terrain-profile-planned-negative' : 'route-terrain-profile-planned'}
            points={chartPointsAttr(line.points)}
            fill="none"
            stroke={line.negative ? ROUTE_LOW_CLEARANCE_CSS : PLANNED_LINE_CSS}
            strokeWidth={line.negative ? 5 : 3}
            strokeLinejoin="round"
          />
        ))}
        {geometry.maxTerrainMarker ? (
          <path
            data-testid="route-terrain-profile-max-marker"
            d={`M${geometry.maxTerrainMarker.x},${geometry.maxTerrainMarker.y - 3} l-6,-11 h12 z`}
            fill="#f3f4f6"
          />
        ) : null}
        <line x1={VB.padLeft} x2={plotRight} y1={plotBottom} y2={plotBottom} stroke="#6b7280" strokeWidth="1" />
        <text x={VB.padLeft} y={VB.height - 8} fontSize="17" fill="#9ca3af">
          0
        </text>
        <text x={plotRight} y={VB.height - 8} textAnchor="end" fontSize="17" fill="#9ca3af">
          {geometry.totalDistanceNm.toFixed(1)} nm
        </text>
        <text x={(VB.padLeft + plotRight) / 2} y={VB.height - 8} textAnchor="middle" fontSize="17" fill="#6b7280">
          出発からの距離
        </text>
      </svg>
      <figcaption className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] leading-snug text-gray-300">
        <span>
          <span aria-hidden className="mr-1 inline-block h-2 w-3 align-middle" style={{ backgroundColor: '#8b7355' }} />
          地形
        </span>
        <span>
          <span aria-hidden className="mr-1 inline-block h-0.5 w-3 align-middle" style={{ backgroundColor: PLANNED_LINE_CSS }} />
          計画高度
        </span>
        {hasNegative ? (
          <span className="font-semibold text-red-300" data-testid="route-terrain-profile-negative-legend">
            <span aria-hidden className="mr-1 inline-block h-1 w-3 align-middle" style={{ backgroundColor: ROUTE_LOW_CLEARANCE_CSS }} />
            赤：計画高度が地形より低い
          </span>
        ) : null}
        {thresholdFt !== null ? (
          <span>
            <span aria-hidden className="mr-1 inline-block w-3 border-t border-dashed border-gray-300 align-middle" />
            点線：地形＋{formatClearanceFeet(thresholdFt)} ft（しきい値）
          </span>
        ) : null}
        {hasUnknown ? <span>斜線：地形未取得</span> : null}
        <span>▼：地形の最高点</span>
      </figcaption>
    </figure>
  );
};
