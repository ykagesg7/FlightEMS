import type { RouteSegment } from '../../../../../types';
import type {
  FlightCameraMode,
  FlightImageryMode,
  FlightPlaybackSpeed,
  FlightViewControls,
  Waypoint3D,
} from './types';
import { createFlightViewControls, derivePlannedPreviewAltitudeFt } from './types';
import {
  DEFAULT_CLEARANCE_THRESHOLD_FT,
  parseClearanceThresholdFt,
  type ClearanceThresholdFt,
} from './routeClearanceSegments';

export type Planning3dViewerUiState = {
  viewControls: FlightViewControls;
  playbackSpeed: FlightPlaybackSpeed;
  cameraMode: FlightCameraMode;
  imageryMode: FlightImageryMode;
  /** 地形余裕の判定しきい値（ft）。経路中心線上の計画高度のみで判定 */
  clearanceThresholdFt: ClearanceThresholdFt;
};

export function planning3dRouteGeometryKey(waypoints: Waypoint3D[]): string {
  return waypoints
    .map((w) => `${w.name}\t${w.lat.toFixed(6)}\t${w.lon.toFixed(6)}\t${w.altFt}`)
    .join('\n');
}

export function createDefaultPlanning3dViewerUi(
  waypoints: Waypoint3D[],
  routeSegments?: RouteSegment[],
): Planning3dViewerUiState {
  return {
    viewControls: createFlightViewControls(waypoints, routeSegments),
    playbackSpeed: 1,
    cameraMode: 'chase',
    imageryMode: 'gsi',
    clearanceThresholdFt: DEFAULT_CLEARANCE_THRESHOLD_FT,
  };
}

export function clonePlanning3dViewerUi(ui: Planning3dViewerUiState): Planning3dViewerUiState {
  return {
    playbackSpeed: ui.playbackSpeed,
    cameraMode: ui.cameraMode,
    imageryMode: ui.imageryMode,
    clearanceThresholdFt: ui.clearanceThresholdFt,
    viewControls: { ...ui.viewControls },
  };
}

export function previewAltitudeSliderBounds(plannedAltitudeFt: number): {
  minFt: number;
  maxFt: number;
} {
  const spanMin = Math.max(500, plannedAltitudeFt - 10_000);
  const spanMax = Math.min(60_000, plannedAltitudeFt + 15_000);
  const minFt = Math.min(spanMin, plannedAltitudeFt);
  const maxFt = Math.max(spanMax, plannedAltitudeFt);
  return { minFt, maxFt };
}

export function syncViewControlsPlannedPreviewAltitude(
  viewControls: FlightViewControls,
  plannedAltitudeFt: number,
  userAdjustedPreview: boolean,
): FlightViewControls {
  const { minFt, maxFt } = previewAltitudeSliderBounds(plannedAltitudeFt);
  const targetFt = userAdjustedPreview ? viewControls.previewAltitudeFt : plannedAltitudeFt;
  const clamped = Math.min(maxFt, Math.max(minFt, targetFt));
  if (clamped === viewControls.previewAltitudeFt) {
    return viewControls;
  }
  return { ...viewControls, previewAltitudeFt: clamped };
}

export function parsePlanning3dViewerUi(
  raw: unknown,
  waypoints: Waypoint3D[],
  routeSegments?: RouteSegment[],
): Planning3dViewerUiState {
  const defaults = createDefaultPlanning3dViewerUi(waypoints, routeSegments);
  if (!raw || typeof raw !== 'object') return defaults;
  const rec = raw as Record<string, unknown>;
  const viewRaw = rec.viewControls;
  let viewControls = defaults.viewControls;
  if (viewRaw && typeof viewRaw === 'object') {
    const v = viewRaw as Record<string, unknown>;
    viewControls = {
      previewAltitudeFt:
        typeof v.previewAltitudeFt === 'number'
          ? v.previewAltitudeFt
          : defaults.viewControls.previewAltitudeFt,
      chaseDistanceM:
        typeof v.chaseDistanceM === 'number'
          ? v.chaseDistanceM
          : defaults.viewControls.chaseDistanceM,
      chasePitchDeg:
        typeof v.chasePitchDeg === 'number'
          ? v.chasePitchDeg
          : defaults.viewControls.chasePitchDeg,
    };
  }
  const playbackSpeed =
    rec.playbackSpeed === 1 || rec.playbackSpeed === 2 || rec.playbackSpeed === 3
      ? rec.playbackSpeed
      : defaults.playbackSpeed;
  const cameraMode: FlightCameraMode =
    rec.cameraMode === 'cockpit' ? 'cockpit' : defaults.cameraMode;
  const imageryMode: FlightImageryMode =
    rec.imageryMode === 'google' ? 'google' : defaults.imageryMode;
  const clearanceThresholdFt = parseClearanceThresholdFt(rec.clearanceThresholdFt);
  const plannedFt = derivePlannedPreviewAltitudeFt(waypoints, routeSegments);
  return {
    viewControls: syncViewControlsPlannedPreviewAltitude(
      viewControls,
      plannedFt,
      typeof (viewRaw as Record<string, unknown> | undefined)?.previewAltitudeFt === 'number',
    ),
    playbackSpeed,
    cameraMode,
    imageryMode,
    clearanceThresholdFt,
  };
}