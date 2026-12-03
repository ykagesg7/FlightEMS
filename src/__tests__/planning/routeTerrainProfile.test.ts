import { describe, expect, it, vi, beforeEach } from 'vitest';
import { aircraftPresets } from '../../data/aircraftPresets';
import { applyNavLogToPlan } from '../../pages/planning/nav/computeNavLog';
import { computeNavLog } from '../../pages/planning/nav/computeNavLog';
import {
  breakpointsFromFlightPlan,
  plannedAltitudesMatchNavProfile,
  sampleRoutePathAtIntervalNm,
  sampleRoutePathForClearanceProfile,
} from '../../pages/planning/profile/routeSegmentGeometry';
import { buildRouteProfileSamples } from '../../pages/planning/profile/buildRouteSamples';
import {
  gsiDemRgbToElevationFt,
  gsiDemRgbToElevationM,
  isGsiDemNoDataRgb,
} from '../../pages/planning/components/flight/flightViewer3d/gsiDemPngAnalysis';
import { flightPlanToWaypoint3D } from '../../pages/planning/components/flight/flightViewer3d/flightPlanToWaypoint3D';
import { GROUND_ROUTE_SAMPLE_NM } from '../../pages/planning/components/flight/flightViewer3d/flightViewerGroundRoute';
import {
  GsiDemTileCache,
  resetSharedGsiDemTileCacheForTests,
} from '../../pages/planning/components/flight/flightViewer3d/gsiDemTileCache';
import {
  buildRouteTerrainProfile,
  decodeDemTileFromResponse,
  decodeDemTileWithHtmlImage,
  latLonToGsiDemTilePixel,
  resetRouteTerrainInFlightFetchesForTests,
  terrainFtFromDemPixelBuffer,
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

function planWithNavLog(): FlightPlan {
  const log = computeNavLog({
    plan: {
      speed: 250,
      altitude: 30_000,
      departureTime: '10:00',
      groundTempC: 15,
      groundElevationFt: 32,
      aircraftId: 't4',
      initialFuelLb: 5000,
      taxiFuelLb: 200,
      reserveFuelLb: 800,
      cruiseFuelFlowLbPerHr: 2200,
    },
    points: [
      { id: 'RJFF', latitude: 33.5844, longitude: 130.451, elevationFt: 32 },
      { id: 'RJTT', latitude: 35.5494, longitude: 139.7798, elevationFt: 21 },
    ],
    includeVerticalProfile: true,
    preset: aircraftPresets[0],
  });
  const base: FlightPlan = {
    departure: {
      value: 'RJFF',
      label: 'RJFF',
      name: 'RJFF',
      type: 'civilian',
      latitude: 33.5844,
      longitude: 130.451,
      properties: { id: 'RJFF', 'Elev(ft)': 32 },
    },
    arrival: {
      value: 'RJTT',
      label: 'RJTT',
      name: 'RJTT',
      type: 'civilian',
      latitude: 35.5494,
      longitude: 139.7798,
      properties: { id: 'RJTT', 'Elev(ft)': 21 },
    },
    waypoints: [],
    speed: 250,
    altitude: 30_000,
    departureTime: '10:00',
    groundTempC: 15,
    groundElevationFt: 32,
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
  };
  return applyNavLogToPlan(base, log);
}

describe('gsiDem RGB elevation decode', () => {
  it('treats sea no-data as 0 m', () => {
    expect(isGsiDemNoDataRgb(128, 0, 0)).toBe(true);
    expect(gsiDemRgbToElevationM(128, 0, 0)).toBe(0);
    expect(gsiDemRgbToElevationFt(128, 0, 0)).toBe(0);
  });

  it('decodes positive elevation from RGB', () => {
    const m = gsiDemRgbToElevationM(1, 78, 96);
    expect(m).toBeCloseTo(856.0, 2);
  });
});

describe('route path sampling', () => {
  it('adds breakpoints and leg midpoints for clearance sampling', () => {
    const breakpoints = [
      { label: 'A', lat: 36.5, lon: 137.5, distanceNm: 0, plannedFt: 3000, speedKts: 120 },
      { label: 'B', lat: 36.2, lon: 137.5, distanceNm: 31, plannedFt: 3000, speedKts: 120 },
    ];
    const coarse = sampleRoutePathAtIntervalNm(breakpoints, 0.5);
    const clearance = sampleRoutePathForClearanceProfile(breakpoints, 0.5);
    expect(clearance.length).toBeGreaterThanOrEqual(coarse.length);
    expect(clearance.some((s) => Math.abs(s.distanceNm - 15.5) < 0.05)).toBe(true);
    expect(clearance[0]!.distanceNm).toBe(0);
    expect(clearance.at(-1)!.distanceNm).toBe(31);
  });

  it('uses GROUND_ROUTE_SAMPLE_NM spacing along legs', () => {
    const breakpoints = [
      { label: 'A', lat: 0, lon: 0, distanceNm: 0, plannedFt: 0, speedKts: 120 },
      { label: 'B', lat: 0, lon: 1, distanceNm: 0.5, plannedFt: 10_000, speedKts: 120 },
    ];
    const samples = sampleRoutePathAtIntervalNm(breakpoints, GROUND_ROUTE_SAMPLE_NM);
    expect(samples.length).toBeGreaterThan(1);
    const spacing = samples[1]!.distanceNm - samples[0]!.distanceNm;
    expect(spacing).toBeCloseTo(0.5 / Math.ceil(0.5 / GROUND_ROUTE_SAMPLE_NM), 5);
  });

  it('computes clearance as planned minus terrain', async () => {
    const plan = planWithNavLog();
    const cache = new GsiDemTileCache();
    const tilePixels = new Map();
    const level = 14;
    const breakpoints = breakpointsFromFlightPlan(plan)!;
    const sample = sampleRoutePathAtIntervalNm(breakpoints, 5000)[0]!;
    const { tileX, tileY, pixelX, pixelY } = latLonToGsiDemTilePixel(
      sample.lat,
      sample.lon,
      level,
    );
    const buffer = { data: makeMinimalRgba(500), width: 256, height: 256 };
    tilePixels.set(`${level}/${tileX}/${tileY}`, buffer);
    const profile = await buildRouteTerrainProfile(plan, {
      sampleNm: 5000,
      demLevel: level,
      tileCache: cache,
      tilePixelCache: tilePixels,
      fetchFn: vi.fn(async () => ({ ok: false, status: 404 } as Response)),
    });
    const pt = profile![0]!;
    expect(pt.terrainKnown).toBe(true);
    const terrainFt = terrainFtFromDemPixelBuffer(buffer, pixelX, pixelY);
    expect(pt.clearanceFt).toBeCloseTo(pt.plannedFt - terrainFt, 3);
  });
});

describe('dem tile decode', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('returns missing for non-ok response', async () => {
    expect(await decodeDemTileFromResponse({ ok: false, status: 404 } as Response)).toBe('missing');
  });

  it('exposes Image+canvas DEM decode fallback for Safari', () => {
    expect(typeof decodeDemTileWithHtmlImage).toBe('function');
  });
});

describe('dem tile cache sharing', () => {
  beforeEach(() => {
    resetSharedGsiDemTileCacheForTests();
    resetRouteTerrainInFlightFetchesForTests();
  });

  it('does not fetch the same tile twice for two nearby samples', async () => {
    const plan = planWithNavLog();
    const cache = new GsiDemTileCache();
    let fetchCount = 0;
    const fetchFn = vi.fn(async () => {
      fetchCount += 1;
      return { ok: false, status: 404 } as Response;
    });

    await buildRouteTerrainProfile(plan, {
      sampleNm: 0.01,
      tileCache: cache,
      fetchFn,
    });

    expect(fetchCount).toBeGreaterThan(0);
    const firstCount = fetchCount;
    await buildRouteTerrainProfile(plan, {
      sampleNm: 0.01,
      tileCache: cache,
      fetchFn,
    });
    expect(fetchCount).toBe(firstCount);
  });
});

describe('NavLog planned altitude alignment', () => {
  it('breakpoints match Route Profile samples', () => {
    const plan = planWithNavLog();
    const breakpoints = breakpointsFromFlightPlan(plan);
    expect(breakpoints).not.toBeNull();
    expect(plannedAltitudesMatchNavProfile(plan, breakpoints!)).toBe(true);
  });

  it('flightPlanToWaypoint3D uses NavLog segment end altitudes including TOC/TOD', () => {
    const plan = planWithNavLog();
    const wps = flightPlanToWaypoint3D(plan);
    expect(wps).not.toBeNull();
    const profile = buildRouteProfileSamples(plan);
    expect(wps!.length).toBe(profile.length);
    for (let i = 0; i < profile.length; i++) {
      expect(wps![i]!.altFt).toBeCloseTo(profile[i]!.altitudeFt, 3);
    }
    const labels = wps!.map((w) => w.name);
    expect(labels).toContain('TOC');
    expect(labels).toContain('TOD');
  });
});