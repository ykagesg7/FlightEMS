import { Cartesian3, Color, ColorMaterialProperty, type Viewer } from 'cesium';
import { feetToMeters } from './flightViewer3dMath';
import {
  splitRouteTerrainProfileByNegativeClearance,
  type RouteClearancePolylineSegment,
} from './routeClearanceSegments';
import type { RouteTerrainProfilePoint } from './routeTerrainProfile';

export const ROUTE_POLYLINE_ID = 'flight-viewer-route-line';
export const ROUTE_CLEARANCE_POLYLINE_PREFIX = 'flight-viewer-route-clearance-';

const ROUTE_MAGENTA_CSS = '#FF00FF';
/** 差がマイナスの区間（断面図の赤と同じ色） */
export const ROUTE_LOW_CLEARANCE_CSS = '#FF3333';

function materialForSegment(insufficient: boolean): ColorMaterialProperty {
  const css = insufficient ? ROUTE_LOW_CLEARANCE_CSS : ROUTE_MAGENTA_CSS;
  return new ColorMaterialProperty(Color.fromCssColorString(css).withAlpha(0.92));
}

/**
 * 経路の空中ポリラインの見た目。
 * 差がマイナスの区間は計画高度が地形より低いため、線は地形の中に入る。
 * depthFailMaterial を同じ色で付けて、山に隠れても見えるようにする
 *（地上ルートの depthFailMaterial と同じ手法）。
 */
export function routeAirPolylineGraphics(insufficient: boolean): {
  width: number;
  material: ColorMaterialProperty;
  depthFailMaterial: ColorMaterialProperty;
} {
  return {
    width: insufficient ? 5 : 3,
    material: materialForSegment(insufficient),
    depthFailMaterial: materialForSegment(insufficient),
  };
}

export function isRouteAirPolylineEntityId(id: string): boolean {
  return id === ROUTE_POLYLINE_ID || id.startsWith(ROUTE_CLEARANCE_POLYLINE_PREFIX);
}

export function removeRouteAirPolylines(viewer: Viewer): void {
  const toRemove = viewer.entities.values.filter((e) => {
    const id = e.id;
    return typeof id === 'string' && isRouteAirPolylineEntityId(id);
  });
  for (const entity of toRemove) {
    viewer.entities.remove(entity);
  }
}

export function positionsFromProfilePoints(points: RouteTerrainProfilePoint[]): Cartesian3[] {
  return points.map((p) => Cartesian3.fromDegrees(p.lon, p.lat, feetToMeters(p.plannedFt)));
}

export function addDefaultRouteAirPolyline(viewer: Viewer, positions: Cartesian3[]): void {
  if (positions.length < 2) return;
  viewer.entities.add({
    id: ROUTE_POLYLINE_ID,
    polyline: {
      positions,
      ...routeAirPolylineGraphics(false),
    },
  });
}

export function addClearanceColoredRoutePolylines(
  viewer: Viewer,
  segments: RouteClearancePolylineSegment[],
): void {
  segments.forEach((seg, index) => {
    const positions = positionsFromProfilePoints(seg.points);
    if (positions.length < 2) return;
    viewer.entities.add({
      id: `${ROUTE_CLEARANCE_POLYLINE_PREFIX}${index}`,
      polyline: {
        positions,
        ...routeAirPolylineGraphics(seg.insufficient),
      },
    });
  });
}

/** 差（計画高度 − 地形）がマイナスの区間だけを赤にする（しきい値ボタンの値は使わない） */
export function applyClearanceProfileToRoutePolylines(
  viewer: Viewer,
  profile: RouteTerrainProfilePoint[],
): void {
  const segments = splitRouteTerrainProfileByNegativeClearance(profile);
  removeRouteAirPolylines(viewer);
  addClearanceColoredRoutePolylines(viewer, segments);
}
