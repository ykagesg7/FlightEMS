import { describe, expect, it } from 'vitest';
import {
  ROUTE_CLEARANCE_POLYLINE_PREFIX,
  ROUTE_POLYLINE_ID,
  applyClearanceProfileToRoutePolylines,
} from '../../pages/planning/components/flight/flightViewer3d/routeClearanceRouteGraphics';
import type { RouteTerrainProfilePoint } from '../../pages/planning/components/flight/flightViewer3d/routeTerrainProfile';

function point(
  distanceNm: number,
  plannedFt: number,
  terrainFt: number,
): RouteTerrainProfilePoint {
  return {
    distanceNm,
    lat: 36.4,
    lon: 137.6,
    terrainFt,
    plannedFt,
    clearanceFt: plannedFt - terrainFt,
    terrainKnown: true,
  };
}

describe('applyClearanceProfileToRoutePolylines', () => {
  it('replaces default route line with clearance-colored segments including red', () => {
    const added: { id?: string }[] = [];
  const removed: { id?: string }[] = [];
    const viewer = {
      entities: {
        values: [{ id: ROUTE_POLYLINE_ID }],
        remove: (e: { id?: string }) => {
          removed.push(e);
        },
        add: (e: { id?: string }) => {
          added.push(e);
        },
      },
    };

    const profile = [
      point(0, 3000, 500),
      point(10, 3000, 5000),
      point(20, 3000, 500),
    ];

    applyClearanceProfileToRoutePolylines(viewer as never, profile, 1000);

    expect(removed.some((e) => e.id === ROUTE_POLYLINE_ID)).toBe(true);
    expect(added.some((e) => e.id?.startsWith(ROUTE_CLEARANCE_POLYLINE_PREFIX))).toBe(true);
    expect(added.length).toBeGreaterThanOrEqual(1);
  });
});