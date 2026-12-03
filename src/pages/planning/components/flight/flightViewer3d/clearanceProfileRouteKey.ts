import type { FlightPlan } from '../../../../../types';
import { collectNavPoints } from '../../../nav/navPoints';
import { clearanceProfileInputReady } from './planning3dClearanceEligibility';

/** 余裕プロファイル再取得のトリガー用。オブジェクト同一性ではなく経路内容で比較する。 */
export function buildClearanceProfileRouteKey(plan: FlightPlan | null | undefined): string | null {
  if (!clearanceProfileInputReady(plan)) return null;
  const p = plan!;
  const parts: string[] = [];

  for (const pt of collectNavPoints(p)) {
    const elev =
      typeof pt.elevationFt === 'number' && Number.isFinite(pt.elevationFt)
        ? pt.elevationFt.toFixed(1)
        : '';
    parts.push(
      `p:${pt.id}:${pt.latitude.toFixed(6)}:${pt.longitude.toFixed(6)}:${elev}`,
    );
  }

  for (const seg of p.routeSegments) {
    const endAlt =
      typeof seg.endAltitudeFt === 'number' ? seg.endAltitudeFt.toFixed(1) : '';
    const startAlt =
      typeof seg.startAltitudeFt === 'number' ? seg.startAltitudeFt.toFixed(1) : '';
    parts.push(
      `s:${seg.from}->${seg.to}:${seg.distance.toFixed(4)}:${seg.altitude}:${endAlt}:${startAlt}`,
    );
  }

  const overrides = p.segmentOverrides;
  const overrideKeys = overrides ? Object.keys(overrides).sort() : [];
  for (const key of overrideKeys) {
    const ov = overrides![key];
    if (!ov) continue;
    const cas = typeof ov.casKt === 'number' ? ov.casKt : '';
    const alt = typeof ov.altitudeFt === 'number' ? ov.altitudeFt : '';
    parts.push(`o:${key}:${cas}:${alt}`);
  }

  parts.push(`plan:${p.altitude}:${p.groundElevationFt ?? 0}`);
  return parts.join('\n');
}