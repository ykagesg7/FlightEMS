import { useEffect, useState } from 'react';
import type { FlightPlan } from '../../../types';
import { buildClearanceProfileRouteKey } from '../components/flight/flightViewer3d/clearanceProfileRouteKey';
import { clearanceProfileInputReady } from '../components/flight/flightViewer3d/planning3dClearanceEligibility';
import type { RouteClearanceCheckState } from './preflightChecks';

/**
 * 3D ビューア（Cesium）を開かなくても余裕判定を走らせる。
 * 取得は余裕判定と同じ loadRouteClearanceProfileForViewer（同時6枚・25秒打ち切り）。
 * タイルは共有キャッシュと進行中の取得のまとめを使うので、3D を同時に開いても二重には取らない。
 */
export function useRouteClearanceCheck(
  plan: FlightPlan | null,
  enabled: boolean,
): RouteClearanceCheckState {
  const routeKey = plan ? buildClearanceProfileRouteKey(plan) : null;
  const [state, setState] = useState<RouteClearanceCheckState>({ status: 'idle', profile: null });

  useEffect(() => {
    if (!enabled || !plan || !routeKey || !clearanceProfileInputReady(plan)) {
      setState({ status: 'idle', profile: null });
      return undefined;
    }
    let cancelled = false;
    setState({ status: 'loading', profile: null });
    void import('../components/flight/flightViewer3d/routeClearanceProfileLoad')
      .then(({ loadRouteClearanceProfileForViewer }) => loadRouteClearanceProfileForViewer(plan))
      .then((result) => {
        if (cancelled) return;
        if (result.terrainStatus === 'unavailable') {
          setState({ status: 'unavailable', profile: null });
          return;
        }
        setState({ status: result.terrainStatus, profile: result.profile });
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'unavailable', profile: null });
      });
    return () => {
      cancelled = true;
    };
    // routeKey が同じ間は取り直さない（plan の他の項目の変化では走らせない）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey, enabled]);

  return state;
}
