import { beforeEach, describe, expect, it, vi } from 'vitest';
import { aircraftPresets } from '../../data/aircraftPresets';
import { applyNavLogToPlan, computeNavLog } from '../../pages/planning/nav/computeNavLog';
import {
  breakpointsFromFlightPlan,
  sampleRoutePathAtIntervalNm,
} from '../../pages/planning/profile/routeSegmentGeometry';
import {
  buildRouteTerrainProfile,
  latLonToGsiDemTilePixel,
  resetRouteTerrainInFlightFetchesForTests,
  terrainFtFromDemPixelBuffer,
  terrainSampleAtLatLon,
} from '../../pages/planning/components/flight/flightViewer3d/routeTerrainProfile';
import {
  GsiDemTileCache,
  resetSharedGsiDemTileCacheForTests,
} from '../../pages/planning/components/flight/flightViewer3d/gsiDemTileCache';
import {
  deriveRouteClearanceTerrainStatus,
  profileHasJudgedClearanceSegments,
} from '../../pages/planning/components/flight/flightViewer3d/routeClearanceProfileStatus';
import type { FlightPlan } from '../../types';

function makeMinimalRgba(heightM: number): Uint8ClampedArray {
  let encoded = Math.round(heightM * 100);
  if (encoded < 0) encoded += 16_777_216;
  const r = Math.floor(encoded / 65_536);
  const g = Math.floor((encoded % 65_536) / 256);
  const b = encoded % 256;
  const data = new Uint8ClampedArray(256 * 256 * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = 255;
  }
  return data;
}

function navaidOnlyAlpinePlan(): FlightPlan {
  const log = computeNavLog({
    plan: {
      speed: 120,
      altitude: 3000,
      departureTime: '10:00',
      groundTempC: 15,
      groundElevationFt: 0,
      aircraftId: 't4',
      initialFuelLb: 5000,
      taxiFuelLb: 200,
      reserveFuelLb: 800,
      cruiseFuelFlowLbPerHr: 2200,
    },
    points: [
      { id: 'MBE', latitude: 36.6917, longitude: 137.6625, elevationFt: 0 },
      { id: 'KMC', latitude: 36.1667, longitude: 137.6333, elevationFt: 0 },
    ],
    includeVerticalProfile: false,
    preset: aircraftPresets[0],
  });
  return applyNavLogToPlan(
    {
      waypoints: [
        {
          id: 'MBE',
          latitude: 36.6917,
          longitude: 137.6625,
          name: 'MBE',
          frequency: '',
          type: 'navaid',
        },
        {
          id: 'KMC',
          latitude: 36.1667,
          longitude: 137.6333,
          name: 'KMC',
          frequency: '',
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
      routeSegments: [],
      aircraftId: 't4',
      initialFuelLb: 5000,
      taxiFuelLb: 200,
      reserveFuelLb: 800,
      cruiseFuelFlowLbPerHr: 2200,
    },
    log,
  );
}

describe('routeTerrainProfile clearance fixes', () => {
  beforeEach(() => {
    resetSharedGsiDemTileCacheForTests();
    resetRouteTerrainInFlightFetchesForTests();
  });

  it('builds breakpoints for navaid-only routes without departure airport', () => {
    const plan = navaidOnlyAlpinePlan();
    const breakpoints = breakpointsFromFlightPlan(plan);
    expect(breakpoints).not.toBeNull();
    expect(breakpoints!.length).toBeGreaterThanOrEqual(2);
    expect(breakpoints![0]!.label).toBe('MBE');
    expect(breakpoints!.at(-1)?.label).toBe('KMC');
  });

  it('returns terrainKnown false instead of 0 ft when tile is missing', async () => {
    const cache = new GsiDemTileCache();
    const sample = await terrainSampleAtLatLon(
      36.1,
      137.6,
      14,
      cache,
      new Map(),
      vi.fn(async () => ({ ok: false, status: 404 } as Response)),
    );
    expect(sample.terrainKnown).toBe(false);
    expect(sample.terrainFt).toBeNull();
  });

  it('builds profile with insufficient clearance when DEM shows high terrain', async () => {
    const plan = navaidOnlyAlpinePlan();
    const cache = new GsiDemTileCache();
    const tilePixels = new Map();
    const level = 14;
    const breakpoints = breakpointsFromFlightPlan(plan)!;
    const pathSamples = sampleRoutePathAtIntervalNm(breakpoints, 0.25);
    for (const sample of pathSamples) {
      const { tileX, tileY } = latLonToGsiDemTilePixel(sample.lat, sample.lon, level);
      const key = `${level}/${tileX}/${tileY}`;
      if (!tilePixels.has(key)) {
        tilePixels.set(key, { data: makeMinimalRgba(3500), width: 256, height: 256 });
      }
    }

    const profile = await buildRouteTerrainProfile(plan, {
      sampleNm: 0.25,
      demLevel: level,
      tileCache: cache,
      tilePixelCache: tilePixels,
      fetchFn: vi.fn(async () => ({ ok: false, status: 404 } as Response)),
    });
    expect(profile?.length).toBeGreaterThan(0);
    const known = profile!.filter((p) => p.terrainKnown);
    expect(known.length).toBeGreaterThan(0);
    expect(known.some((p) => (p.clearanceFt ?? 0) < 1000)).toBe(true);
    expect(deriveRouteClearanceTerrainStatus(profile!)).not.toBe('unavailable');
    expect(profileHasJudgedClearanceSegments(profile!, 1000)).toBe(true);
  });

  it('marks profile unavailable when all tile fetches fail', async () => {
    const plan = navaidOnlyAlpinePlan();
    const profile = await buildRouteTerrainProfile(plan, {
      sampleNm: 0.5,
      fetchFn: vi.fn(async () => ({ ok: false, status: 404 } as Response)),
    });
    expect(deriveRouteClearanceTerrainStatus(profile)).toBe('unavailable');
    expect(profile?.every((p) => !p.terrainKnown)).toBe(true);
    expect(profile?.every((p) => p.terrainFt === null)).toBe(true);
  });
});