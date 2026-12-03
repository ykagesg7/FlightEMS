import { describe, expect, it } from 'vitest';
import { stabilizeFlightPlanForClearance } from '../../pages/planning/components/flight/flightViewer3d/planning3dFlightPlanStable';
import type { FlightPlan } from '../../types';

function basePlan(): FlightPlan {
  return {
    departure: undefined,
    arrival: undefined,
    waypoints: [],
    speed: 120,
    altitude: 3000,
    departureTime: '10:00',
    groundTempC: 15,
    groundElevationFt: 0,
    totalDistance: 1,
    ete: '0:01',
    eta: '10:01',
    tas: 120,
    mach: 0,
    routeSegments: [{ from: 'A', to: 'B', speed: 120, bearing: 0, altitude: 3000, eta: '', distance: 1, duration: '', fuelUsedLb: 0, fuelRemainingLb: 0, frequency: '' }],
    aircraftId: 't4',
    initialFuelLb: 5000,
    taxiFuelLb: 200,
    reserveFuelLb: 800,
    cruiseFuelFlowLbPerHr: 2200,
  };
}

describe('stabilizeFlightPlanForClearance', () => {
  it('returns the same reference when route key is unchanged', () => {
    const key = 'route-key-v1';
    const first = basePlan();
    const r1 = stabilizeFlightPlanForClearance(first, key, null);
    const second = { ...basePlan(), eta: '99:99' };
    const r2 = stabilizeFlightPlanForClearance(second, key, r1.cache);
    expect(r2.plan).toBe(r1.plan);
  });

  it('returns a new reference when route key changes', () => {
    const first = basePlan();
    const r1 = stabilizeFlightPlanForClearance(first, 'k1', null);
    const updated = { ...basePlan(), eta: '11:11' };
    const r2 = stabilizeFlightPlanForClearance(updated, 'k2', r1.cache);
    expect(r2.plan).toBe(updated);
    expect(r2.plan).not.toBe(r1.plan);
  });
});