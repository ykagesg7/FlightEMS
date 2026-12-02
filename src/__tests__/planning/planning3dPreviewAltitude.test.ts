import { describe, expect, it } from 'vitest';
import type { RouteSegment } from '../../types';
import {
  createDefaultPlanning3dViewerUi,
  previewAltitudeSliderBounds,
  syncViewControlsPlannedPreviewAltitude,
} from '../../pages/planning/components/flight/flightViewer3d/planning3dViewerUi';
import {
  createFlightViewControls,
  derivePlannedPreviewAltitudeFt,
} from '../../pages/planning/components/flight/flightViewer3d/types';

describe('derivePlannedPreviewAltitudeFt', () => {
  const lowWaypoints = [
    { name: 'DEP', lat: 35.7, lon: 140.4, altFt: 141 },
    { name: 'WP', lat: 35.8, lon: 140.5, altFt: 30_000 },
    { name: 'ARR', lat: 35.9, lon: 140.6, altFt: 79 },
  ];

  const cruiseSegments: RouteSegment[] = [
    {
      from: 'DEP',
      to: 'TOC',
      speed: 120,
      bearing: 90,
      altitude: 12_000,
      eta: '',
      distance: 5,
      phase: 'climb',
      endAltitudeFt: 15_000,
    },
    {
      from: 'TOC',
      to: 'TOD',
      speed: 140,
      bearing: 90,
      altitude: 15_000,
      eta: '',
      distance: 10,
      phase: 'cruise',
      endAltitudeFt: 15_000,
    },
    {
      from: 'TOD',
      to: 'ARR',
      speed: 120,
      bearing: 90,
      altitude: 8000,
      eta: '',
      distance: 4,
      phase: 'descent',
      endAltitudeFt: 79,
    },
  ];

  it('uses NavLog cruise segment altitude instead of legacy waypoint max', () => {
    expect(derivePlannedPreviewAltitudeFt(lowWaypoints, cruiseSegments)).toBe(15_000);
  });

  it('initial view controls match 15_000 ft cruise plan', () => {
    const ui = createDefaultPlanning3dViewerUi(lowWaypoints, cruiseSegments);
    expect(ui.viewControls.previewAltitudeFt).toBe(15_000);
    expect(createFlightViewControls(lowWaypoints, cruiseSegments).previewAltitudeFt).toBe(15_000);
  });
});

describe('previewAltitudeSliderBounds', () => {
  it('includes a 3_000 ft planned altitude inside min and max', () => {
    const { minFt, maxFt } = previewAltitudeSliderBounds(3000);
    expect(minFt).toBeLessThanOrEqual(3000);
    expect(maxFt).toBeGreaterThanOrEqual(3000);
  });
});

describe('syncViewControlsPlannedPreviewAltitude', () => {
  it('follows planned altitude until the user adjusts the slider', () => {
    const base = createFlightViewControls(
      [{ name: 'A', lat: 1, lon: 2, altFt: 3000 }],
      [],
    );
    const synced = syncViewControlsPlannedPreviewAltitude(base, 15_000, false);
    expect(synced.previewAltitudeFt).toBe(15_000);

    const held = syncViewControlsPlannedPreviewAltitude(
      { ...base, previewAltitudeFt: 12_000 },
      15_000,
      true,
    );
    expect(held.previewAltitudeFt).toBe(12_000);
  });
});