import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CLEARANCE_THRESHOLD_FT,
  isInsufficientClearance,
  parseClearanceThresholdFt,
  splitRouteTerrainProfileByClearance,
} from '../../pages/planning/components/flight/flightViewer3d/routeClearanceSegments';
import type { RouteTerrainProfilePoint } from '../../pages/planning/components/flight/flightViewer3d/routeTerrainProfile';

function point(
  distanceNm: number,
  clearanceFt: number,
): RouteTerrainProfilePoint {
  return {
    distanceNm,
    lat: 33,
    lon: 130,
    terrainFt: 1000,
    plannedFt: 1000 + clearanceFt,
    clearanceFt,
  };
}

describe('routeClearanceSegments', () => {
  it('parses allowed thresholds and falls back to default', () => {
    expect(parseClearanceThresholdFt(500)).toBe(500);
    expect(parseClearanceThresholdFt(2000)).toBe(2000);
    expect(parseClearanceThresholdFt(750)).toBe(DEFAULT_CLEARANCE_THRESHOLD_FT);
    expect(parseClearanceThresholdFt('1000')).toBe(DEFAULT_CLEARANCE_THRESHOLD_FT);
  });

  it('treats clearance strictly below threshold as insufficient', () => {
    expect(isInsufficientClearance(999, 1000)).toBe(true);
    expect(isInsufficientClearance(1000, 1000)).toBe(false);
    expect(isInsufficientClearance(1001, 1000)).toBe(false);
  });

  it('splits consecutive runs into magenta and red segments', () => {
    const profile = [
      point(0, 2000),
      point(0.1, 2000),
      point(0.2, 500),
      point(0.3, 500),
      point(0.4, 1500),
    ];
    const segments = splitRouteTerrainProfileByClearance(profile, 1000);
    expect(segments).toHaveLength(3);
    expect(segments.map((s) => s.insufficient)).toEqual([false, true, false]);
    expect(segments[0]!.points).toHaveLength(2);
    expect(segments[1]!.points).toHaveLength(2);
    expect(segments[2]!.points).toHaveLength(2);
  });

  it('handles threshold boundary on a single sample', () => {
    const profile = [point(0, 1000), point(0.1, 999)];
    const segments = splitRouteTerrainProfileByClearance(profile, 1000);
    expect(segments).toHaveLength(2);
    expect(segments[0]!.insufficient).toBe(false);
    expect(segments[1]!.insufficient).toBe(true);
  });
});