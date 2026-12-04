import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aircraftPresets } from '../../data/aircraftPresets';
import { applyNavLogToPlan, computeNavLog } from '../../pages/planning/nav/computeNavLog';
import { buildClearanceProfileRouteKey } from '../../pages/planning/components/flight/flightViewer3d/clearanceProfileRouteKey';
import {
  ROUTE_CLEARANCE_PROFILE_TIMEOUT_MS,
  ROUTE_CLEARANCE_SAMPLE_NM,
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
import {
  decodeGsiStyleDemPngResponse,
  encodeGsiStyleDemPng,
} from './helpers/gsiDemPngFixture';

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
      { id: 'MBE', latitude: 36.156, longitude: 137.9198, elevationFt: 0 },
      { id: 'KMC', latitude: 36.3965, longitude: 136.4051, elevationFt: 0 },
    ],
    includeVerticalProfile: false,
    preset: aircraftPresets[0],
  });
  return applyNavLogToPlan(
    {
      waypoints: [
        {
          id: 'MBE',
          latitude: 36.156,
          longitude: 137.9198,
          name: 'MBE',
          type: 'navaid',
          coordinates: [137.9198, 36.156],
        },
        {
          id: 'KMC',
          latitude: 36.3965,
          longitude: 136.4051,
          name: 'KMC',
          type: 'navaid',
          coordinates: [136.4051, 36.3965],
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

  it('MBE-KMC（実際の座標）: タイルは fetch → PNG 読み取りで取得し、同時取得は最大6枚、同じタイルは1回だけ', async () => {
    vi.restoreAllMocks();
    const cache = new GsiDemTileCache();
    const level = 14;
    const pathSamples =
      routeTerrainProfile.samplePlannedRoutePath(plan, ROUTE_CLEARANCE_SAMPLE_NM, true) ?? [];
    const routeTiles = new Set(
      pathSamples.map((sample) => {
        const { tileX, tileY } = latLonToGsiDemTilePixel(sample.lat, sample.lon, level);
        return gsiDemTileKey(level, tileX, tileY);
      }),
    );
    expect(pathSamples.length).toBeGreaterThan(120);
    expect(routeTiles.size).toBeGreaterThan(60);

    const png = encodeGsiStyleDemPng(2166.5);
    let active = 0;
    let maxActive = 0;
    const requested: string[] = [];
    const fetchFn = vi.fn(async (input: RequestInfo | URL) => {
      requested.push(String(input));
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((r) => setTimeout(r, 20));
      active -= 1;
      return new Response(png, { status: 200, headers: { 'content-type': 'image/png' } });
    }) as unknown as typeof fetch;

    const result = await loadRouteClearanceProfileForViewer(plan, {
      demLevel: level,
      tileCache: cache,
      fetchFn,
      decodeTileResponse: decodeGsiStyleDemPngResponse,
    });

    expect(result.reason).toBe('success');
    expect(result.terrainStatus).toBe('ready');
    expect(result.profile?.every((p) => p.terrainKnown)).toBe(true);
    // PNG の RGB から読んだ標高（2166.5 m ≒ 7,108 ft）
    const terrainFt = result.profile![0]!.terrainFt!;
    expect(Math.round(terrainFt)).toBe(Math.round(2166.5 * 3.280839895));
    expect(profileHasJudgedClearanceSegments(result.profile!, 1000)).toBe(true);

    expect(maxActive).toBeLessThanOrEqual(6);
    expect(maxActive).toBeGreaterThan(1);
    expect(requested.length).toBe(routeTiles.size);
    expect(new Set(requested).size).toBe(requested.length);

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

  it('遅い回線（1枚 5 秒）: 25 秒で打ち切っても、取れた区間は残して一部未判定（partial）にする', async () => {
    vi.restoreAllMocks();
    vi.useFakeTimers();
    const cache = new GsiDemTileCache();
    const png = encodeGsiStyleDemPng(1500);
    let started = 0;
    const fetchFn = vi.fn(async () => {
      started += 1;
      await new Promise((r) => setTimeout(r, 5_000));
      return new Response(png, { status: 200, headers: { 'content-type': 'image/png' } });
    }) as unknown as typeof fetch;

    const promise = loadRouteClearanceProfileForViewer(plan, {
      tileCache: cache,
      fetchFn,
      decodeTileResponse: decodeGsiStyleDemPngResponse,
    });
    await vi.advanceTimersByTimeAsync(ROUTE_CLEARANCE_PROFILE_TIMEOUT_MS + 10);
    const result = await promise;

    expect(result.reason).toBe('timeout');
    expect(result.terrainStatus).toBe('partial');
    const profile = result.profile!;
    const known = profile.filter((p) => p.terrainKnown).length;
    expect(known).toBeGreaterThan(0);
    expect(known).toBeLessThan(profile.length);
    // 6 枚同時 × 5 秒ごと → 25 秒までに 4 回分（24 枚）が終わる
    expect(known).toBeGreaterThanOrEqual(6);
    expect(profileHasJudgedClearanceSegments(profile, 1000)).toBe(true);
    expect(started).toBeGreaterThan(6);

    // 打ち切り後は、順番待ちのタイル取得を始めない
    const startedAtTimeout = started;
    await vi.advanceTimersByTimeAsync(30_000);
    expect(started).toBe(startedAtTimeout);
  });

  it('遅い回線で 25 秒までに1枚も取れなければ、従来どおり判定できない（unavailable）', async () => {
    vi.restoreAllMocks();
    vi.useFakeTimers();
    const cache = new GsiDemTileCache();
    const png = encodeGsiStyleDemPng(1500);
    const fetchFn = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 60_000));
      return new Response(png, { status: 200, headers: { 'content-type': 'image/png' } });
    }) as unknown as typeof fetch;

    const promise = loadRouteClearanceProfileForViewer(plan, {
      tileCache: cache,
      fetchFn,
      decodeTileResponse: decodeGsiStyleDemPngResponse,
    });
    await vi.advanceTimersByTimeAsync(ROUTE_CLEARANCE_PROFILE_TIMEOUT_MS + 10);
    const result = await promise;
    expect(result).toEqual({ terrainStatus: 'unavailable', profile: null, reason: 'timeout' });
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

  it('uses a default timeout of 25 seconds and a tile concurrency of 6', () => {
    expect(ROUTE_CLEARANCE_PROFILE_TIMEOUT_MS).toBe(25_000);
    expect(routeTerrainProfile.ROUTE_CLEARANCE_TILE_FETCH_CONCURRENCY).toBe(6);
  });
});