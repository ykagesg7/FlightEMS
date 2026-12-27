import { Cartesian3, Math as CesiumMath, Matrix4, type Viewer } from 'cesium';
import { calculateTrueBearing } from '../../../../../utils/bearing';
import type { Waypoint3D } from './types';

export type FlightCameraPresetId = 'route-overview' | 'top-down' | 'departure' | 'arrival';

function unlockCamera(viewer: Viewer): void {
  viewer.camera.lookAtTransform(Matrix4.IDENTITY);
}

function routeBearingDeg(from: Waypoint3D, to: Waypoint3D): number {
  return calculateTrueBearing(from.lat, from.lon, to.lat, to.lon);
}

/**
 * 再生中のチェイス追従を止め、プリセット視点へワンショットで切り替える。
 */
export function applyFlightCameraPreset(
  viewer: Viewer,
  preset: FlightCameraPresetId,
  waypoints: Waypoint3D[],
): void {
  if (waypoints.length === 0 || viewer.isDestroyed()) return;
  unlockCamera(viewer);

  const dep = waypoints[0]!;
  const arr = waypoints[waypoints.length - 1]!;
  const mid = waypoints[Math.floor(waypoints.length / 2)]!;

  switch (preset) {
    case 'route-overview':
      viewer.camera.setView({
        destination: Cartesian3.fromDegrees(mid.lon, mid.lat - 0.35, 85_000),
        orientation: {
          heading: 0,
          pitch: CesiumMath.toRadians(-38),
          roll: 0,
        },
      });
      break;
    case 'top-down':
      viewer.camera.setView({
        destination: Cartesian3.fromDegrees(mid.lon, mid.lat, 120_000),
        orientation: {
          heading: 0,
          pitch: CesiumMath.toRadians(-90),
          roll: 0,
        },
      });
      break;
    case 'departure': {
      const next = waypoints[1] ?? arr;
      const heading = routeBearingDeg(dep, next);
      viewer.camera.setView({
        destination: Cartesian3.fromDegrees(dep.lon, dep.lat, 25_000),
        orientation: {
          heading: CesiumMath.toRadians(heading),
          pitch: CesiumMath.toRadians(-25),
          roll: 0,
        },
      });
      break;
    }
    case 'arrival': {
      const prev = waypoints.length >= 2 ? waypoints[waypoints.length - 2]! : dep;
      const heading = routeBearingDeg(prev, arr);
      viewer.camera.setView({
        destination: Cartesian3.fromDegrees(arr.lon, arr.lat, 18_000),
        orientation: {
          heading: CesiumMath.toRadians(heading),
          pitch: CesiumMath.toRadians(-22),
          roll: 0,
        },
      });
      break;
    }
    default: {
      const _exhaustive: never = preset;
      return _exhaustive;
    }
  }
}

export const FLIGHT_CAMERA_PRESETS: { id: FlightCameraPresetId; label: string }[] = [
  { id: 'route-overview', label: '経路全体' },
  { id: 'top-down', label: '真上' },
  { id: 'departure', label: '出発側' },
  { id: 'arrival', label: '到着進入' },
];