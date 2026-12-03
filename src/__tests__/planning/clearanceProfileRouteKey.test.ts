import { describe, expect, it } from 'vitest';
import { buildClearanceProfileRouteKey } from '../../pages/planning/components/flight/flightViewer3d/clearanceProfileRouteKey';
import type { FlightPlan } from '../../types';

function minimalPlanWithSegments(
  segments: FlightPlan['routeSegments'],
): FlightPlan {
  return {
    departure: undefined,
    arrival: undefined,
    waypoints: [
      {
        id: 'A',
        latitude: 36.6917,
        longitude: 137.6625,
        name: 'A',
        type: 'navaid',
      },
      {
        id: 'B',
        latitude: 36.1667,
        longitude: 137.6333,
        name: 'B',
        type: 'navaid',
      },
    ],
    speed: 120,
    altitude: 3000,
    departureTime: '10:00',
    groundTempC: 15,
    groundElevationFt: 0,
    totalDistance: 0,
    ete: '',
    eta: '',
    tas: 0,
    mach: 0,
    routeSegments: segments,
    aircraftId: 't4',
    initialFuelLb: 5000,
    taxiFuelLb: 200,
    reserveFuelLb: 800,
    cruiseFuelFlowLbPerHr: 2200,
  };
}

describe('buildClearanceProfileRouteKey', () => {
  it('does not throw when route segment distance is missing', () => {
    const plan = minimalPlanWithSegments([
      {
        from: 'A',
        to: 'B',
        speed: 120,
        bearing: 0,
        altitude: 3000,
        eta: '',
        distance: undefined as unknown as number,
        duration: '',
        fuelUsedLb: 0,
        fuelRemainingLb: 0,
        frequency: '',
      },
    ]);
    expect(() => buildClearanceProfileRouteKey(plan)).not.toThrow();
    const key = buildClearanceProfileRouteKey(plan);
    expect(key).toContain('s:A->B:');
    expect(key).toContain(':3000:');
  });
});