import type { RouteClearanceCheckState } from '../../../briefing/preflightChecks';
import { splitRouteTerrainProfileByNegativeClearance } from './routeClearanceSegments';
import { formatClearanceFeet } from './routeClearanceSummary';

export type Planning3dClearanceHeaderTone = 'muted' | 'loading' | 'ok' | 'caution' | 'problem';

export type Planning3dClearanceHeaderSummary = {
  label: string;
  tone: Planning3dClearanceHeaderTone;
};

/**
 * 3D カード見出し用の短い余裕要約（Cesium 未マウント時も useRouteClearanceCheck の結果だけで表示）。
 */
export function summarizePlanning3dClearanceHeader(
  state: RouteClearanceCheckState,
): Planning3dClearanceHeaderSummary {
  const { status, profile } = state;
  if (status === 'idle') {
    return { label: '余裕：ルート未設定', tone: 'muted' };
  }
  if (status === 'loading') {
    return { label: '余裕：取得中…', tone: 'loading' };
  }
  if (status === 'unavailable' || !profile?.length) {
    return { label: '余裕：地形未取得', tone: 'muted' };
  }

  const negativeRuns = splitRouteTerrainProfileByNegativeClearance(profile).filter((s) => s.insufficient);
  let minDiff: number | null = null;
  for (const p of profile) {
    if (p.terrainKnown && p.clearanceFt !== null && (minDiff === null || p.clearanceFt < minDiff)) {
      minDiff = p.clearanceFt;
    }
  }

  if (negativeRuns.length > 0) {
    const minLabel =
      minDiff !== null && minDiff < 0 ? `・最小 ${formatClearanceFeet(minDiff)} ft` : '';
    return {
      label: `余裕：要注意 ${negativeRuns.length} 区間${minLabel}`,
      tone: 'problem',
    };
  }

  if (status === 'partial') {
    return {
      label: '余裕：一部未判定・取得区間は安全',
      tone: 'caution',
    };
  }

  const minOk =
    minDiff !== null ? `（最小 ${formatClearanceFeet(minDiff)} ft）` : '';
  return {
    label: `余裕：安全${minOk}`,
    tone: 'ok',
  };
}