import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aircraftPresets } from '../../data/aircraftPresets';
import { applyNavLogToPlan, computeNavLog } from '../../pages/planning/nav/computeNavLog';
import { buildClearanceProfileRouteKey } from '../../pages/planning/components/flight/flightViewer3d/clearanceProfileRouteKey';
import {
  ROUTE_CLEARANCE_PROFILE_TIMEOUT_MS,
  ROUTE_CLEARANCE_SAMPLE_NM,
  RouteClearanceProfileTimeoutError,
  buildRouteTerrainProfileWithTimeout,
  loadRouteClearanceProfileForViewer,
} from '../../pages/planning/components/flight/flightViewer3d/routeClearanceProfileLoad';
import { profileHasJudgedClearanceSegments } from '../../pages/planning/components/flight/flightViewer3d/routeClearanceProfileStatus';
import {
  applyClearanceProfileToRoutePolylines,
  ROUTE_CLEARANCE_POLYLINE_PREFIX,
} from '../../pages/planning/components/flight/flightViewer3d/routeClearanceRouteGraphics';
import {
  GsiDemTileCache,
  gsiDemTileKey,
  resetSharedGsiDemTileCacheForTests,
} from '../../pages/planning/components/flight/flightViewer3d/gsiDemTileCache';
import * as routeTerrainProfile from '../../pages/planning/components/flight/flightViewer3d/routeTerrainProfile';
import {
  latLonToGsiDemTilePixel,
  resetRouteTerrainInFlightFetchesForTests,
} from '../../pages/planning/components/flight/flightViewer3d/routeTerrainProfile';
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

function navaidPlan(): FlightPlan {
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
          type: 'navaid',
          coordinates: [137.6625, 36.6917],
        },
        {
          id: 'KMC',
          latitude: 36.1667,
          longitude: 137.6333,
          name: 'KMC',
          type: 'navaid',
          coordinates: [137.6333, 36.1667],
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

describe('clearanceProfileRouteKey', () => {
  it('returns the same key for equal route content with different object identity', () => {
    const a = navaidPlan();
    const b = structuredClone(a);
    b.eta = '99:99';
    expect(buildClearanceProfileRouteKey(a)).toBe(buildClearanceProfileRouteKey(b));
  });

  it('changes the key when waypoint coordinates change', () => {
    const a = navaidPlan();
    const b = structuredClone(a);
    b.waypoints[0]!.latitude += 0.01;
    expect(buildClearanceProfileRouteKey(a)).not.toBe(buildClearanceProfileRouteKey(b));
  });
});

describe('loadRouteClearanceProfileForViewer', () => {
  const plan = navaidPlan();

  beforeEach(() => {
    vi.restoreAllMocks();
    resetSharedGsiDemTileCacheForTests();
    resetRouteTerrainInFlightFetchesForTests();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('uses default clearance sample spacing and path anchors', async () => {
    const profile = [
      {
        distanceNm: 0,
        lat: 36.1,
        lon: 137.6,
        terrainFt: 1000,
        plannedFt: 3000,
        clearanceFt: 2000,
        terrainKnown: true,
      },
    ];
    const spy = vi.spyOn(routeTerrainProfile, 'buildRouteTerrainProfile').mockResolvedValue(profile);
    await loadRouteClearanceProfileForViewer(plan);
    expect(ROUTE_CLEARANCE_SAMPLE_NM).toBe(0.5);
    expect(spy).toHaveBeenCalledWith(
      plan,
      expect.objectContaining({
        sampleNm: 0.5,
        useClearancePathSampling: true,
      }),
    );
  });

  it('completes MBE-KMC within 25s and yields insufficient clearance for apply', async () => {
    vi.restoreAllMocks();
    const cache = new GsiDemTileCache();
    const tilePixels = new Map();
    const level = 14;
    const pathSamples =
      routeTerrainProfile.samplePlannedRoutePath(plan, ROUTE_CLEARANCE_SAMPLE_NM, true) ?? [];
    expect(pathSamples.length).toBeLessThan(120);
    for (const sample of pathSamples) {
      const { tileX, tileY } = latLonToGsiDemTilePixel(sample.lat, sample.lon, level);
      const key = gsiDemTileKey(level, tileX, tileY);
      if (!tilePixels.has(key)) {
        tilePixels.set(key, { data: makeMinimalRgba(3500), width: 256, height: 256 });
      }
    }

    const fetchDelayMs = 12;
    const fetchFn = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, fetchDelayMs));
      return { ok: false, status: 404 } as Response;
    });

    const start = performance.now();
    const result = await loadRouteClearanceProfileForViewer(plan, {
      demLevel: level,
      tileCache: cache,
      tilePixelCache: tilePixels,
      fetchFn,
    });
    const elapsed = performance.now() - start;

    expect(elapsed).toBeLessThan(ROUTE_CLEARANCE_PROFILE_TIMEOUT_MS);
    expect(result.reason).toBe('success');
    expect(result.profile?.length).toBeGreaterThan(0);
    expect(profileHasJudgedClearanceSegments(result.profile!, 1000)).toBe(true);

    const added: { id?: string }[] = [];
    const viewer = {
      entities: {
        values: [],
        remove: vi.fn(),
        add: (e: { id?: string }) => {
          added.push(e);
        },
      },
    };
    applyClearanceProfileToRoutePolylines(viewer as never, result.profile!, 1000);
    expect(added.some((e) => e.id?.startsWith(ROUTE_CLEARANCE_POLYLINE_PREFIX))).toBe(true);
  });

  it('ends with ready or partial on success', async () => {
    const profile = [
      {
        distanceNm: 0,
        lat: 36.1,
        lon: 137.6,
        terrainFt: 1000,
        plannedFt: 3000,
        clearanceFt: 2000,
        terrainKnown: true,
      },
    ];
    vi.spyOn(routeTerrainProfile, 'buildRouteTerrainProfile').mockResolvedValue(profile);
    const result = await loadRouteClearanceProfileForViewer(plan);
    expect(result.reason).toBe('success');
    expect(result.terrainStatus === 'ready' || result.terrainStatus === 'partial').toBe(true);
  });

  it('ends unavailable on timeout', async () => {
    vi.useFakeTimers();
    vi.spyOn(routeTerrainProfile, 'buildRouteTerrainProfile').mockImplementation(
      () => new Promise(() => {}),
    );
    const promise = loadRouteClearanceProfileForViewer(plan, {}, 50);
    await vi.advanceTimersByTimeAsync(60);
    const result = await promise;
    expect(result).toEqual({
      terrainStatus: 'unavailable',
      profile: null,
      reason: 'timeout',
    });
  });

  it('ends unavailable on build rejection', async () => {
    vi.spyOn(routeTerrainProfile, 'buildRouteTerrainProfile').mockRejectedValue(
      new Error('network'),
    );
    const result = await loadRouteClearanceProfileForViewer(plan);
    expect(result).toEqual({
      terrainStatus: 'unavailable',
      profile: null,
      reason: 'error',
    });
  });

  it('uses a default timeout of 25 seconds', () => {
    expect(ROUTE_CLEARANCE_PROFILE_TIMEOUT_MS).toBe(25_000);
  });

  it('buildRouteTerrainProfileWithTimeout rejects with timeout error', async () => {
    vi.useFakeTimers();
    vi.spyOn(routeTerrainProfile, 'buildRouteTerrainProfile').mockImplementation(
      () => new Promise(() => {}),
    );
    const promise = buildRouteTerrainProfileWithTimeout(plan, {}, 100);
    const assertRejects = expect(promise).rejects.toBeInstanceOf(
      RouteClearanceProfileTimeoutError,
    );
    await vi.advanceTimersByTimeAsync(100);
    await assertRejects;
  });
});