import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { FlightViewerClearanceNotice } from '../../pages/planning/components/flight/flightViewer3d/flightViewer3dControls';
import {
  formatClearanceFeet,
  summarizeRouteClearanceTerrain,
} from '../../pages/planning/components/flight/flightViewer3d/routeClearanceSummary';
import type { RouteTerrainProfilePoint } from '../../pages/planning/components/flight/flightViewer3d/routeTerrainProfile';

function pt(
  distanceNm: number,
  plannedFt: number,
  terrainFt: number | null,
): RouteTerrainProfilePoint {
  return {
    distanceNm,
    lat: 36.2,
    lon: 137.5,
    terrainFt,
    plannedFt,
    clearanceFt: terrainFt === null ? null : plannedFt - terrainFt,
    terrainKnown: terrainFt !== null,
  };
}

describe('summarizeRouteClearanceTerrain', () => {
  it('uses the highest known terrain and the planned altitude at that point', () => {
    const summary = summarizeRouteClearanceTerrain([
      pt(0, 1500, 2221),
      pt(12, 1980, 7108),
      pt(30, 3000, null),
      pt(60, 3000, 2261),
    ]);
    expect(summary).toEqual({
      maxTerrainFt: 7108,
      plannedFtAtMaxTerrain: 1980,
      differenceFt: 1980 - 7108,
      distanceNmAtMaxTerrain: 12,
      knownCount: 3,
      totalCount: 4,
    });
  });

  it('returns null when no point has terrain', () => {
    expect(summarizeRouteClearanceTerrain([pt(0, 3000, null)])).toBeNull();
  });

  it('formats negative feet with a minus sign', () => {
    expect(formatClearanceFeet(-5128.4)).toBe('−5,128');
    expect(formatClearanceFeet(7108)).toBe('7,108');
  });
});

describe('FlightViewerClearanceNotice', () => {
  const summary = {
    maxTerrainFt: 7108,
    plannedFtAtMaxTerrain: 1980,
    differenceFt: -5128,
    distanceNmAtMaxTerrain: 12,
    knownCount: 70,
    totalCount: 151,
  };

  it('shows 一部未判定 and the numbers for partial', () => {
    render(<FlightViewerClearanceNotice status="partial" summary={summary} />);
    const box = screen.getByTestId('flight-viewer-clearance-partial');
    expect(box.textContent).toContain('一部未判定');
    expect(box.textContent).toContain('70/151');
    expect(screen.getByTestId('flight-viewer-clearance-difference').textContent).toBe('−5,128 ft');
    expect(box.getAttribute('role')).toBe('alert');
  });

  it('shows the previous 判定できない message only when nothing was obtained', () => {
    render(<FlightViewerClearanceNotice status="unavailable" summary={null} />);
    expect(screen.getByTestId('flight-viewer-clearance-unavailable').textContent).toContain(
      '地形を取得できず、余裕判定を行っていません',
    );
    expect(screen.queryByTestId('flight-viewer-clearance-summary')).toBeNull();
  });

  it('renders nothing when idle', () => {
    const { container } = render(<FlightViewerClearanceNotice status="idle" summary={null} />);
    expect(container.innerHTML).toBe('');
  });
});
