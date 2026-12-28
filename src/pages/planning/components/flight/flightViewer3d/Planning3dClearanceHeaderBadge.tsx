import React, { useMemo } from 'react';
import type { RouteClearanceCheckState } from '../../../briefing/preflightChecks';
import {
  summarizePlanning3dClearanceHeader,
  type Planning3dClearanceHeaderTone,
} from './planning3dClearanceHeaderSummary';

const TONE_CLASS: Record<Planning3dClearanceHeaderTone, string> = {
  muted: 'border-gray-600/60 bg-black/30 text-gray-300',
  loading: 'border-brand-primary/35 bg-brand-primary/10 text-gray-200',
  ok: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-100',
  caution: 'border-amber-400/45 bg-amber-500/15 text-amber-50',
  problem: 'border-red-400/55 bg-red-500/15 text-red-100',
};

type Props = {
  clearanceState: RouteClearanceCheckState;
};

export const Planning3dClearanceHeaderBadge: React.FC<Props> = ({ clearanceState }) => {
  const summary = useMemo(
    () => summarizePlanning3dClearanceHeader(clearanceState),
    [clearanceState],
  );

  return (
    <span
      className={`max-w-[min(100%,18rem)] shrink truncate rounded border px-2 py-0.5 text-xs font-normal leading-snug tabular-nums ${TONE_CLASS[summary.tone]}`}
      data-testid="planning-3d-clearance-header-badge"
      title={summary.label}
    >
      {summary.label}
    </span>
  );
};