import type { FlightPlan } from '../../../../../types';
import { collectNavPoints } from '../../../nav/navPoints';
import type { RouteClearanceTerrainStatus } from './routeClearanceProfileStatus';

/** NavLog 区間があり、幾何上 2 点以上あれば余裕プロファイルを構築可能 */
export function clearanceProfileInputReady(plan: FlightPlan | null | undefined): boolean {
  if (!plan?.routeSegments?.length) return false;
  return collectNavPoints(plan).length >= 2;
}

export function clearanceAirportsComplete(plan: FlightPlan | null | undefined): boolean {
  return Boolean(plan?.departure && plan?.arrival);
}

/**
 * 出発・到着未設定かつ判定を開始できないときだけヒントを出す。
 * NAVAID のみ 2 点以上＋NavLog 区間がある場合は waypoint で判定するためヒント不要。
 */
export function shouldShowClearanceAirportHint(
  plan: FlightPlan | null | undefined,
  status: RouteClearanceTerrainStatus,
): boolean {
  if (!plan || clearanceAirportsComplete(plan)) return false;
  if (clearanceProfileInputReady(plan)) return false;
  return status === 'idle';
}