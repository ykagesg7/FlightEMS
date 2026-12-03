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

const CLEARANCE_SAMPLE_DEDUPE_EPS_NM = 0.02;

function dedupeRoutePathSamples(samples: RoutePathSample[]): RoutePathSample[] {
  const sorted = [...samples].sort((a, b) => a.distanceNm - b.distanceNm);
  const out: RoutePathSample[] = [];
  for (const sample of sorted) {
    const last = out.at(-1);
    if (
      last &&
      Math.abs(last.distanceNm - sample.distanceNm) < CLEARANCE_SAMPLE_DEDUPE_EPS_NM &&
      Math.abs(last.lat - sample.lat) < 1e-6 &&
      Math.abs(last.lon - sample.lon) < 1e-6
    ) {
      continue;
    }
    out.push(sample);
  }
  return out;
}

/**
 * 余裕プロファイル用: 一定間隔に加え、折れ点と各レグ中点を必ず含める（細い尾根の取りこぼし軽減）。
 */
export function sampleRoutePathForClearanceProfile(
  breakpoints: RouteBreakpoint[],
  sampleNm: number,
): RoutePathSample[] {
  const intervalSamples = sampleRoutePathAtIntervalNm(breakpoints, sampleNm);
  const anchors: RoutePathSample[] = [];
  for (let i = 0; i < breakpoints.length; i++) {
    const bp = breakpoints[i]!;
    anchors.push({
      distanceNm: bp.distanceNm,
      lat: bp.lat,
      lon: bp.lon,
      plannedFt: bp.plannedFt,
    });
    if (i < breakpoints.length - 1) {
      const next = breakpoints[i + 1]!;
      const legDist = next.distanceNm - bp.distanceNm;
      anchors.push({
        distanceNm: bp.distanceNm + legDist * 0.5,
        lat: bp.lat + (next.lat - bp.lat) * 0.5,
        lon: bp.lon + (next.lon - bp.lon) * 0.5,
        plannedFt: bp.plannedFt + (next.plannedFt - bp.plannedFt) * 0.5,
      });
    }
  }
  return dedupeRoutePathSamples([...intervalSamples, ...anchors]);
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