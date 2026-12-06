import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CLEARANCE_THRESHOLD_FT,
  classifyClearancePoint,
  clearanceInsufficientBetweenPoints,
  parseClearanceThresholdFt,
  splitRouteTerrainProfileByNegativeClearance,
} from '../../pages/planning/components/flight/flightViewer3d/routeClearanceSegments';
import type { RouteTerrainProfilePoint } from '../../pages/planning/components/flight/flightViewer3d/routeTerrainProfile';
import { deriveRouteClearanceTerrainStatus } from '../../pages/planning/components/flight/flightViewer3d/routeClearanceProfileStatus';
import { shouldShowClearanceAirportHint } from '../../pages/planning/components/flight/flightViewer3d/planning3dClearanceEligibility';
import type { FlightPlan } from '../../types';

function point(
  distanceNm: number,
  plannedFt: number,
  terrainFt: number | null,
  terrainKnown: boolean,
): RouteTerrainProfilePoint {
  const clearanceFt =
    terrainKnown && terrainFt !== null ? plannedFt - terrainFt : null;
  return {
    distanceNm,
    lat: 33,
    lon: 130,
    terrainFt,
    plannedFt,
    clearanceFt,
    terrainKnown,
  };
}

describe('routeClearanceSegments', () => {
  it('parses allowed thresholds and falls back to default', () => {
    expect(parseClearanceThresholdFt(500)).toBe(500);
    expect(parseClearanceThresholdFt(2000)).toBe(2000);
    expect(parseClearanceThresholdFt(750)).toBe(DEFAULT_CLEARANCE_THRESHOLD_FT);
    expect(parseClearanceThresholdFt('1000')).toBe(DEFAULT_CLEARANCE_THRESHOLD_FT);
  });

  it('does not treat unknown terrain as insufficient', () => {
    const unknown = point(0, 3000, null, false);
    expect(classifyClearancePoint(unknown)).toBe('unknown');
    expect(splitRouteTerrainProfileByNegativeClearance([unknown, unknown]).some((s) => s.insufficient)).toBe(false);
  });

  it('marks planned altitude below mountain terrain as insufficient', () => {
    const low = point(0, 3000, 12_000, true);
    expect(classifyClearancePoint(low)).toBe('insufficient');
    const segments = splitRouteTerrainProfileByNegativeClearance([low, point(0.1, 3000, 11_500, true)]);
    expect(segments.some((s) => s.insufficient)).toBe(true);
  });

  it('keeps small positive clearance out of red regardless of the guide threshold', () => {
    const thin = point(0, 3000, 2900, true);
    expect(classifyClearancePoint(thin)).toBe('sufficient');
    const segments = splitRouteTerrainProfileByNegativeClearance([thin, point(0.1, 3000, 2950, true)]);
    expect(segments.some((s) => s.insufficient)).toBe(false);
  });

  it('splits consecutive runs into magenta and red segments', () => {
    const profile = [
      point(0, 5000, 1000, true),
      point(0.1, 5000, 1000, true),
      point(0.2, 900, 1000, true),
      point(0.3, 900, 1000, true),
      point(0.4, 5000, 1000, true),
    ];
    const segments = splitRouteTerrainProfileByNegativeClearance(profile);
    expect(segments.some((s) => s.insufficient)).toBe(true);
    expect(segments.some((s) => !s.insufficient)).toBe(true);
  });

  it('marks edge red when neighbor terrain peaks exceed clearance', () => {
    const a = point(0, 10_000, 1000, true);
    const b = point(0.5, 9_000, 9500, true);
    expect(clearanceInsufficientBetweenPoints(a, b)).toBe(true);
    const profile = [
      point(0, 10_000, 1000, true),
      point(0.5, 10_000, 9_800, true),
      point(1, 9_700, 10_200, true),
    ];
    const segments = splitRouteTerrainProfileByNegativeClearance(profile);
    expect(segments.some((s) => s.insufficient)).toBe(true);
  });

  it('handles the zero boundary on a single sample', () => {
    const profile = [point(0, 1000, 1000, true), point(0.1, 999, 1000, true)];
    const segments = splitRouteTerrainProfileByNegativeClearance(profile);
    expect(segments.length).toBeGreaterThanOrEqual(1);
    expect(segments.every((s) => s.insufficient)).toBe(true);
  });

  it('derives unavailable when every sample lacks terrain', () => {
    const profile = [point(0, 3000, null, false), point(0.1, 3000, null, false)];
    expect(deriveRouteClearanceTerrainStatus(profile)).toBe('unavailable');
  });
});

describe('planning3dClearanceEligibility hint', () => {
  const basePlan = {
    routeSegments: [{ from: 'A', to: 'B', distance: 10, altitude: 3000, speed: 120 }],
    waypoints: [
      {
        id: 'A',
        latitude: 36.5,
        longitude: 137.5,
        name: 'A',
        frequency: '',
        type: 'navaid' as const,
      },
    ],
  } satisfies Pick<FlightPlan, 'routeSegments' | 'waypoints'>;

  it('shows airport hint when idle and only one nav point', () => {
    expect(shouldShowClearanceAirportHint(basePlan as FlightPlan, 'idle')).toBe(true);
  });

  it('hides hint when two nav waypoints allow clearance without airports', () => {
    const plan = {
      ...basePlan,
      waypoints: [
        ...basePlan.waypoints,
        {
          id: 'B',
          latitude: 36.6,
          longitude: 137.6,
          name: 'B',
          frequency: '',
          type: 'navaid' as const,
        },
      ],
    } as FlightPlan;
    expect(shouldShowClearanceAirportHint(plan, 'idle')).toBe(false);
  });
});