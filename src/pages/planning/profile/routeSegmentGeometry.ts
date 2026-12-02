import type { FlightPlan } from '../../../types';
import { calculateDistance } from '../../../utils';
import { collectNavPoints, interpolateLatLon } from '../nav/navPoints';
import { buildRouteProfileSamples } from './buildRouteSamples';

export type RouteBreakpoint = {
  label: string;
  lat: number;
  lon: number;
  distanceNm: number;
  plannedFt: number;
  speedKts: number;
};

function airportElevFt(plan: FlightPlan): number {
  const raw = plan.departure?.properties?.['Elev(ft)'];
  const n = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : NaN;
  return Number.isFinite(n) ? n : plan.groundElevationFt || 0;
}

/** ルート全長に沿った距離（nm）から緯度経度を補間（幾何レグ直線） */
export function positionAlongNavRouteAtDistanceNm(
  plan: Pick<FlightPlan, 'departure' | 'arrival' | 'waypoints' | 'groundElevationFt'>,
  distanceNm: number,
): { lat: number; lon: number } {
  const points = collectNavPoints(plan);
  if (points.length < 1) return { lat: 0, lon: 0 };
  if (points.length < 2 || distanceNm <= 0) {
    const p = points[0]!;
    return { lat: p.latitude, lon: p.longitude };
  }

  let prevCum = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const legDist = calculateDistance(a.latitude, a.longitude, b.latitude, b.longitude);
    if (distanceNm <= prevCum + legDist + 1e-9) {
      const t = legDist > 0 ? (distanceNm - prevCum) / legDist : 0;
      const pos = interpolateLatLon(a.latitude, a.longitude, b.latitude, b.longitude, t);
      return { lat: pos.latitude, lon: pos.longitude };
    }
    prevCum += legDist;
  }

  const last = points[points.length - 1]!;
  return { lat: last.latitude, lon: last.longitude };
}

/** NavLog の routeSegments（TOC/TOD 含む）から距離・計画高度付きの折れ点列 */
export function breakpointsFromFlightPlan(plan: FlightPlan): RouteBreakpoint[] | null {
  const segments = plan.routeSegments;
  if (!segments?.length) return null;

  const navPoints = collectNavPoints(plan);
  if (navPoints.length < 2) return null;

  const defaultSpeed = plan.speed > 0 ? plan.speed : 120;
  let cumulative = 0;
  const out: RouteBreakpoint[] = [];

  const depPos = positionAlongNavRouteAtDistanceNm(plan, 0);
  const firstNav = navPoints[0]!;
  const cruiseAlt = plan.altitude > 0 ? plan.altitude : 3000;
  const startPlannedFt = plan.departure
    ? airportElevFt(plan)
    : firstNav.elevationFt ?? plan.groundElevationFt ?? cruiseAlt;
  out.push({
    label:
      plan.departure?.value ||
      plan.departure?.name ||
      firstNav.id ||
      segments[0]?.from ||
      'DEP',
    lat: depPos.lat,
    lon: depPos.lon,
    distanceNm: 0,
    plannedFt: startPlannedFt,
    speedKts: defaultSpeed,
  });

  for (const seg of segments) {
    cumulative += seg.distance;
    const pos = positionAlongNavRouteAtDistanceNm(plan, cumulative);
    out.push({
      label: seg.to,
      lat: pos.lat,
      lon: pos.lon,
      distanceNm: cumulative,
      plannedFt:
        typeof seg.endAltitudeFt === 'number'
          ? seg.endAltitudeFt
          : seg.altitude,
      speedKts: seg.speed > 0 ? seg.speed : defaultSpeed,
    });
  }

  return out.length >= 2 ? out : null;
}

export type RoutePathSample = {
  distanceNm: number;
  lat: number;
  lon: number;
  plannedFt: number;
};

/**
 * 折れ点列を一定間隔で補間（距離軸は NavLog セグメント距離の累積）。
 */
export function sampleRoutePathAtIntervalNm(
  breakpoints: RouteBreakpoint[],
  sampleNm: number,
): RoutePathSample[] {
  if (breakpoints.length < 2 || sampleNm <= 0) return [];
  const samples: RoutePathSample[] = [];

  for (let i = 0; i < breakpoints.length - 1; i++) {
    const a = breakpoints[i]!;
    const b = breakpoints[i + 1]!;
    const legDist = b.distanceNm - a.distanceNm;
    const steps = Math.max(1, Math.ceil(legDist / sampleNm));
    const startStep = i === 0 ? 0 : 1;

    for (let s = startStep; s <= steps; s++) {
      const u = s / steps;
      samples.push({
        distanceNm: a.distanceNm + legDist * u,
        lat: a.lat + (b.lat - a.lat) * u,
        lon: a.lon + (b.lon - a.lon) * u,
        plannedFt: a.plannedFt + (b.plannedFt - a.plannedFt) * u,
      });
    }
  }

  return samples;
}

/** buildRouteProfileSamples の各点と折れ点の計画高度が一致することを検証用に比較 */
export function plannedAltitudesMatchNavProfile(plan: FlightPlan, breakpoints: RouteBreakpoint[]): boolean {
  const profile = buildRouteProfileSamples(plan);
  if (profile.length !== breakpoints.length) return false;
  for (let i = 0; i < profile.length; i++) {
    const p = profile[i]!;
    const b = breakpoints[i]!;
    if (Math.abs(p.distanceNm - b.distanceNm) > 0.001) return false;
    if (Math.abs(p.altitudeFt - b.plannedFt) > 0.5) return false;
    if (p.label !== b.label && p.label !== b.label.replace(/^WP/, '')) {
      /* TOC/TOD や空港 ID の表記ゆれは label 一致を要求しない */
    }
  }
  return true;
}