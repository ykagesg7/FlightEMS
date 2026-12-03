import type { FlightPlan } from '../../../../../types';

export type StableFlightPlanCache = { routeKey: string; plan: FlightPlan } | null;

/**
 * 余裕プロファイル用に flightPlan の参照を安定化する（経路キーが同じなら前回と同一参照を返す）。
 */
export function stabilizeFlightPlanForClearance(
  incoming: FlightPlan,
  routeKey: string,
  cache: StableFlightPlanCache,
): { plan: FlightPlan; cache: StableFlightPlanCache } {
  if (cache?.routeKey === routeKey) {
    return { plan: cache.plan, cache };
  }
  const next: StableFlightPlanCache = { routeKey, plan: incoming };
  return { plan: incoming, cache: next };
}