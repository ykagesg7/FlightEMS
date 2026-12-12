import type { FlightPlan } from '../../../../../types';
import { collectNavPoints } from '../../../nav/navPoints';
import { clearanceProfileInputReady } from './planning3dClearanceEligibility';

function finiteNumberLabel(value: unknown, fractionDigits?: number): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '';
  return fractionDigits !== undefined ? value.toFixed(fractionDigits) : String(value);
}

/** 余裕プロファイル再取得のトリガー用。オブジェクト同一性ではなく経路内容で比較する。 */
export function buildClearanceProfileRouteKey(plan: FlightPlan | null | undefined): string | null {
  if (!clearanceProfileInputReady(plan)) return null;
  const p = plan!;
  const parts: string[] = [];

  for (const pt of collectNavPoints(p)) {
    const lat = finiteNumberLabel(pt.latitude, 6);
    const lon = finiteNumberLabel(pt.longitude, 6);
    const elev = finiteNumberLabel(pt.elevationFt, 1);
    const id = pt.id ?? '';
    parts.push(`p:${id}:${lat}:${lon}:${elev}`);
  }

  for (const seg of p.routeSegments) {
    const endAlt = finiteNumberLabel(seg.endAltitudeFt, 1);
    const startAlt = finiteNumberLabel(seg.startAltitudeFt, 1);
    const distance = finiteNumberLabel(seg.distance, 4);
    const altitude = finiteNumberLabel(seg.altitude);
    const from = seg.from ?? '';
    const to = seg.to ?? '';
    parts.push(`s:${from}->${to}:${distance}:${altitude}:${endAlt}:${startAlt}`);
  }

  const overrides = p.segmentOverrides;
  const overrideKeys = overrides ? Object.keys(overrides).sort() : [];
  for (const key of overrideKeys) {
    const ov = overrides![key];
    if (!ov) continue;
    const cas = typeof ov.casKt === 'number' ? ov.casKt : '';
    const alt = typeof ov.altitudeFt === 'number' ? ov.altitudeFt : '';
    const phaseCas = [ov.climbCasKt, ov.cruiseCasKt, ov.descentCasKt]
      .map((v) => (typeof v === 'number' ? v : ''))
      .join('/');
    parts.push(phaseCas === '//' ? `o:${key}:${cas}:${alt}` : `o:${key}:${cas}:${alt}:${phaseCas}`);
  }

  const planAlt = finiteNumberLabel(p.altitude);
  const ground = finiteNumberLabel(p.groundElevationFt);
  parts.push(`plan:${planAlt}:${ground}`);
  return parts.join('\n');
}