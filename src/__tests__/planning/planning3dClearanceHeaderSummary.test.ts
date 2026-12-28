import { describe, expect, it } from 'vitest';
import { summarizePlanning3dClearanceHeader } from '../../pages/planning/components/flight/flightViewer3d/planning3dClearanceHeaderSummary';

describe('summarizePlanning3dClearanceHeader', () => {
  it('reports idle when route is not ready', () => {
    expect(summarizePlanning3dClearanceHeader({ status: 'idle', profile: null }).label).toContain(
      'ルート未設定',
    );
  });

  it('reports negative segment count when clearance is below terrain', () => {
    const summary = summarizePlanning3dClearanceHeader({
      status: 'ready',
      profile: [
        {
          distanceNm: 0,
          plannedFt: 5000,
          terrainFt: 4000,
          terrainKnown: true,
          clearanceFt: 1000,
        },
        {
          distanceNm: 10,
          plannedFt: 3000,
          terrainFt: 5000,
          terrainKnown: true,
          clearanceFt: -2000,
        },
      ],
    });
    expect(summary.tone).toBe('problem');
    expect(summary.label).toContain('要注意');
  });
});