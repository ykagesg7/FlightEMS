import { describe, expect, it } from 'vitest';
import {
  clonePlanning3dViewerUi,
  createDefaultPlanning3dViewerUi,
  parsePlanning3dViewerUi,
} from '../../pages/planning/components/flight/flightViewer3d/planning3dViewerUi';
import { DEFAULT_CLEARANCE_THRESHOLD_FT } from '../../pages/planning/components/flight/flightViewer3d/routeClearanceSegments';

const waypoints = [
  { name: 'A', lat: 33.1, lon: 130.2, altFt: 3000, speedKts: 120 },
  { name: 'B', lat: 33.2, lon: 130.3, altFt: 3000, speedKts: 120 },
];

describe('planning3dViewerUi', () => {
  it('defaults clearance threshold to 1000 ft', () => {
    const ui = createDefaultPlanning3dViewerUi(waypoints);
    expect(ui.clearanceThresholdFt).toBe(DEFAULT_CLEARANCE_THRESHOLD_FT);
  });

  it('parsePlanning3dViewerUi clamps invalid clearance thresholds', () => {
    const parsed = parsePlanning3dViewerUi(
      { clearanceThresholdFt: 12345, viewControls: {}, playbackSpeed: 1, cameraMode: 'chase' },
      waypoints,
    );
    expect(parsed.clearanceThresholdFt).toBe(DEFAULT_CLEARANCE_THRESHOLD_FT);

    const ok = parsePlanning3dViewerUi({ clearanceThresholdFt: 500 }, waypoints);
    expect(ok.clearanceThresholdFt).toBe(500);
  });

  it('clonePlanning3dViewerUi copies clearance threshold for pop-out sync', () => {
    const ui = createDefaultPlanning3dViewerUi(waypoints);
    const copy = clonePlanning3dViewerUi({ ...ui, clearanceThresholdFt: 1500 });
    expect(copy.clearanceThresholdFt).toBe(1500);
    expect(copy.viewControls).not.toBe(ui.viewControls);
  });
});