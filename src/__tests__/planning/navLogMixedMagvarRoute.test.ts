import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computeNavLog } from '../../pages/planning/nav/computeNavLog';
import type { FlightPlan, Waypoint } from '../../types';

const GRID_PATH = join(process.cwd(), 'src/utils/data/gsiGeomag2020DeclinationWest.u16');

function validGridBuffer(): ArrayBuffer {
  const raw = readFileSync(GRID_PATH);
  return raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
}

describe('computeNavLog mixed Japan / overseas route', () => {
  beforeEach(() => {
    vi.stubEnv('GSI_GEOMAG_USE_FETCH', 'true');
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('does not throw when legs span GSI grid and WMM', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/octet-stream' }),
        arrayBuffer: async () => validGridBuffer(),
      }),
    );
    const gsi = await import('../../utils/gsiGeomag2020DeclinationWest');
    gsi.__resetGsiGeomag2020GridForTests();
    await gsi.initGsiGeomag2020DeclinationGrid();

    const points: Waypoint[] = [
      {
        id: 'RJTT',
        name: 'Tokyo',
        latitude: 35.549678,
        longitude: 139.786958,
        elevationFt: 21,
      },
      {
        id: 'GRO',
        name: 'Rome area',
        latitude: 42.7597,
        longitude: 11.0717,
        elevationFt: 0,
      },
    ];

    const plan: Pick<
      FlightPlan,
      | 'speed'
      | 'altitude'
      | 'departureTime'
      | 'groundTempC'
      | 'groundElevationFt'
      | 'segmentOverrides'
      | 'aircraftId'
      | 'initialFuelLb'
      | 'taxiFuelLb'
      | 'reserveFuelLb'
      | 'cruiseFuelFlowLbPerHr'
      | 'alternateFuelLb'
      | 'performanceOverrides'
      | 'descentMode'
    > = {
      speed: 120,
      altitude: 8000,
      departureTime: '10:00',
      groundTempC: 15,
      groundElevationFt: 21,
      segmentOverrides: {},
      aircraftId: 'c172',
      initialFuelLb: 300,
      taxiFuelLb: 2,
      reserveFuelLb: 30,
      cruiseFuelFlowLbPerHr: 8,
      alternateFuelLb: 10,
      performanceOverrides: {},
      descentMode: 'standard',
    };

    expect(() =>
      computeNavLog({ plan, points, includeVerticalProfile: false }),
    ).not.toThrow();

    const log = computeNavLog({ plan, points, includeVerticalProfile: false });
    expect(log.segments).toHaveLength(1);
    const seg = log.segments[0];
    expect(Number.isFinite(seg.magneticVariationDeg)).toBe(true);
    expect(Number.isFinite(seg.magneticCourseDeg)).toBe(true);
    expect(seg.magneticVariationDeg).toBeGreaterThan(-5);
    expect(seg.magneticVariationDeg).toBeLessThan(2);
  });
});