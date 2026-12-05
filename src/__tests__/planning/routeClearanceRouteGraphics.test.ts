import { Cartographic } from 'cesium';
import { describe, expect, it } from 'vitest';
import { feetToMeters } from '../../pages/planning/components/flight/flightViewer3d/flightViewer3dMath';
import {
  ROUTE_CLEARANCE_POLYLINE_PREFIX,
  ROUTE_LOW_CLEARANCE_CSS,
  ROUTE_POLYLINE_ID,
  applyClearanceProfileToRoutePolylines,
  positionsFromProfilePoints,
  routeAirPolylineGraphics,
} from '../../pages/planning/components/flight/flightViewer3d/routeClearanceRouteGraphics';
import { buildTerrainProfileChartGeometry } from '../../pages/planning/components/flight/flightViewer3d/routeTerrainProfileChartGeometry';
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

type FakeEntity = {
  id?: string;
  polyline?: {
    positions?: { x: number; y: number; z: number }[];
    width?: number;
    material?: { color?: { getValue?: () => { red: number; green: number; blue: number } } };
    depthFailMaterial?: { color?: { getValue?: () => { red: number; green: number; blue: number } } };
  };
};

function isCssRed(color: { red: number; green: number; blue: number } | undefined): boolean {
  if (!color) return false;
  return color.red > 0.9 && color.green < 0.3 && color.blue < 0.3;
}

function fakeViewer() {
  const added: FakeEntity[] = [];
  const removed: FakeEntity[] = [];
  return {
    added,
    removed,
    viewer: {
      entities: {
        values: [{ id: ROUTE_POLYLINE_ID }],
        remove: (e: FakeEntity) => {
          removed.push(e);
        },
        add: (e: FakeEntity) => {
          added.push(e);
        },
      },
    },
  };
}

describe('applyClearanceProfileToRoutePolylines', () => {
  it('replaces default route line with clearance-colored segments including red', () => {
    const { viewer, added, removed } = fakeViewer();
    const profile = [point(0, 3000, 500), point(10, 3000, 5000), point(20, 3000, 500)];

    applyClearanceProfileToRoutePolylines(viewer as never, profile);

    expect(removed.some((e) => e.id === ROUTE_POLYLINE_ID)).toBe(true);
    expect(added.some((e) => e.id?.startsWith(ROUTE_CLEARANCE_POLYLINE_PREFIX))).toBe(true);
    expect(added.length).toBeGreaterThanOrEqual(1);
  });

  it('3D の経路線の色の配列は、断面図と同じ区間だけが赤で、赤の線は計画高度（地形より下）に置き、山に隠れないよう depthFail も赤にする', () => {
    const profile = [
      point(0, 3000, 500),
      point(5, 3000, 7262),
      point(10, 3000, 4000),
      point(15, 3000, 500),
    ];
    const geometry = buildTerrainProfileChartGeometry(profile, 1000)!;
    const { viewer, added } = fakeViewer();
    applyClearanceProfileToRoutePolylines(viewer as never, profile);

    const routeFlags = added
      .filter((e) => e.id?.startsWith(ROUTE_CLEARANCE_POLYLINE_PREFIX))
      .map((e) => isCssRed(e.polyline?.material?.color?.getValue?.()));
    expect(routeFlags).toEqual(geometry.plannedLines.map((l) => l.negative));
    expect(routeFlags.some(Boolean)).toBe(true);

    const redEntities = added.filter(
      (e) => e.id?.startsWith(ROUTE_CLEARANCE_POLYLINE_PREFIX) && isCssRed(e.polyline?.material?.color?.getValue?.()),
    );
    expect(redEntities.length).toBeGreaterThan(0);
    for (const entity of redEntities) {
      expect(entity.polyline?.width).toBe(5);
      expect(isCssRed(entity.polyline?.depthFailMaterial?.color?.getValue?.())).toBe(true);
      const heightsM = (entity.polyline?.positions ?? []).map((p) =>
        Cartographic.fromCartesian(p as never).height,
      );
      expect(heightsM.every((h) => Math.abs(h - feetToMeters(3000)) < 0.5)).toBe(true);
      expect(heightsM.every((h) => h < feetToMeters(4000))).toBe(true);
    }

    const graphics = routeAirPolylineGraphics(true);
    expect(graphics.width).toBe(5);
    expect(isCssRed(graphics.material.color.getValue())).toBe(true);
    expect(isCssRed(graphics.depthFailMaterial.color.getValue())).toBe(true);
    expect(ROUTE_LOW_CLEARANCE_CSS).toBe('#FF3333');

    const mid = profile[1]!;
    const midHeightM = Cartographic.fromCartesian(positionsFromProfilePoints([mid, mid])[0]!).height;
    expect(Math.abs(midHeightM - feetToMeters(mid.plannedFt))).toBeLessThan(0.5);
    expect(mid.plannedFt).toBeLessThan(mid.terrainFt!);
  });
});
