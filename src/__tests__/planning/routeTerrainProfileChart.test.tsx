import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { RouteTerrainProfileChart } from '../../pages/planning/components/flight/flightViewer3d/RouteTerrainProfileChart';
import { FlightViewerClearanceNotice } from '../../pages/planning/components/flight/flightViewer3d/flightViewer3dControls';
import {
  ROUTE_CLEARANCE_PROFILE_TIMEOUT_MS,
  loadRouteClearanceProfileForViewer,
} from '../../pages/planning/components/flight/flightViewer3d/routeClearanceProfileLoad';
import {
  ROUTE_CLEARANCE_POLYLINE_PREFIX,
  ROUTE_LOW_CLEARANCE_CSS,
  applyClearanceProfileToRoutePolylines,
} from '../../pages/planning/components/flight/flightViewer3d/routeClearanceRouteGraphics';
import {
  splitRouteTerrainProfileByClearance,
  splitRouteTerrainProfileByNegativeClearance,
} from '../../pages/planning/components/flight/flightViewer3d/routeClearanceSegments';
import { summarizeRouteClearanceTerrain } from '../../pages/planning/components/flight/flightViewer3d/routeClearanceSummary';
import { buildTerrainProfileChartGeometry } from '../../pages/planning/components/flight/flightViewer3d/routeTerrainProfileChartGeometry';
import {
  GsiDemTileCache,
  resetSharedGsiDemTileCacheForTests,
} from '../../pages/planning/components/flight/flightViewer3d/gsiDemTileCache';
import {
  resetRouteTerrainInFlightFetchesForTests,
  type RouteTerrainProfilePoint,
} from '../../pages/planning/components/flight/flightViewer3d/routeTerrainProfile';
import { decodeGsiStyleDemPngResponse, encodeGsiStyleDemPng } from './helpers/gsiDemPngFixture';
import { mbeKmcPlan3000ft, tileWestLonFromUrl } from './helpers/mbeKmcPlan';

function pt(distanceNm: number, plannedFt: number, terrainFt: number | null): RouteTerrainProfilePoint {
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

type FakeEntity = { id?: string; polyline?: { material?: { color?: { getValue?: () => unknown } } } };

function fakeViewer() {
  const added: FakeEntity[] = [];
  return {
    added,
    viewer: { entities: { values: [], remove: vi.fn(), add: (e: FakeEntity) => added.push(e) } },
  };
}

describe('赤の判定（差がマイナスだけ）', () => {
  it('差が +500 ft（しきい値 1000 ft 未満）は赤にしない。差がマイナスだけ赤', () => {
    const profile = [pt(0, 3000, 1000), pt(5, 3000, 2500), pt(10, 3000, 3600), pt(15, 3000, 1000)];
    // 以前の判定（しきい値 1000 ft 未満）では +500 ft の点も赤だった
    expect(splitRouteTerrainProfileByClearance(profile, 1000).filter((s) => s.insufficient).length).toBe(1);
    const red = splitRouteTerrainProfileByNegativeClearance(profile).filter((s) => s.insufficient);
    expect(red).toHaveLength(1);
    expect(red[0]!.points.some((p) => p.distanceNm === 10)).toBe(true);
    expect(red[0]!.points.every((p) => p.distanceNm !== 0)).toBe(true);
  });

  it('しきい値を変えても赤の区間は変わらず、目安の点線だけが動く', () => {
    const profile = [pt(0, 3000, 1000), pt(5, 3000, 2600), pt(10, 3000, 3600), pt(15, 3000, 1000)];
    const g500 = buildTerrainProfileChartGeometry(profile, 500)!;
    const g2000 = buildTerrainProfileChartGeometry(profile, 2000)!;
    expect(g500.plannedLines.map((l) => l.negative)).toEqual(g2000.plannedLines.map((l) => l.negative));
    expect(g500.thresholdLines[0]).not.toEqual(g2000.thresholdLines[0]);
  });

  it('地形未取得の点は 0 ft にせず、斜線の隙間にする', () => {
    const profile = [pt(0, 3000, 1000), pt(5, 3000, 1200), pt(10, 3000, null), pt(15, 3000, 1300), pt(20, 3000, 900)];
    const g = buildTerrainProfileChartGeometry(profile, 1000)!;
    expect(g.unknownSpans).toHaveLength(1);
    expect(g.terrainAreas).toHaveLength(2);
    expect(g.yBottomFt).toBe(0);
  });
});

describe('MBE→KMC（実際の座標）・3000 ft の断面図', () => {
  const plan = mbeKmcPlan3000ft();

  beforeEach(() => {
    vi.restoreAllMocks();
    resetSharedGsiDemTileCacheForTests();
    resetRouteTerrainInFlightFetchesForTests();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('遅いタイル（fake timer）で一部未判定でも、断面図の赤と経路線の赤が一致し、未取得は隙間になる', async () => {
    vi.useFakeTimers();
    const high = encodeGsiStyleDemPng(2200); // 山岳（約 7,218 ft）
    const low = encodeGsiStyleDemPng(300); // 平地（約 984 ft）
    const fetchFn = vi.fn(async (input: RequestInfo | URL) => {
      const lon = tileWestLonFromUrl(String(input));
      await new Promise((r) => setTimeout(r, 3_000));
      const png = lon !== null && lon > 137.3 && lon < 137.7 ? high : low;
      return new Response(png, { status: 200, headers: { 'content-type': 'image/png' } });
    }) as unknown as typeof fetch;

    const promise = loadRouteClearanceProfileForViewer(plan, {
      tileCache: new GsiDemTileCache(),
      fetchFn,
      decodeTileResponse: decodeGsiStyleDemPngResponse,
    });
    await vi.advanceTimersByTimeAsync(ROUTE_CLEARANCE_PROFILE_TIMEOUT_MS + 10);
    const result = await promise;

    expect(result.terrainStatus).toBe('partial');
    const profile = result.profile!;
    const geometry = buildTerrainProfileChartGeometry(profile, 1000)!;
    expect(geometry.unknownSpans.length).toBeGreaterThan(0);

    const summary = summarizeRouteClearanceTerrain(profile)!;
    expect(summary.differenceFt).toBeLessThan(0);
    expect(geometry.plannedLines.some((l) => l.negative)).toBe(true);

    const { viewer, added } = fakeViewer();
    applyClearanceProfileToRoutePolylines(viewer as never, profile);
    const routeRed = added
      .filter((e) => e.id?.startsWith(ROUTE_CLEARANCE_POLYLINE_PREFIX))
      .map((e) => {
        const color = e.polyline?.material?.color?.getValue?.() as { red: number; green: number; blue: number } | undefined;
        return color ? color.red > 0.9 && color.blue < 0.5 : false;
      });
    expect(routeRed).toEqual(geometry.plannedLines.map((l) => l.negative));
    expect(ROUTE_LOW_CLEARANCE_CSS).toBe('#FF3333');
  });
});

describe('RouteTerrainProfileChart（390 幅）', () => {
  const profile = [pt(0, 1500, 2000), pt(10, 3000, 7200), pt(20, 3000, null), pt(30, 3000, 1000)];

  it('固定幅を持たず viewBox で縮む（横スクロールしない）', () => {
    render(<RouteTerrainProfileChart profile={profile} thresholdFt={1000} />);
    const figure = screen.getByTestId('route-terrain-profile-chart');
    const svg = figure.querySelector('svg')!;
    expect(svg.getAttribute('viewBox')).toBe('0 0 600 190');
    expect(svg.getAttribute('width')).toBeNull();
    expect(svg.getAttribute('class')).toContain('w-full');
    expect(figure.className).not.toMatch(/min-w-\[|overflow-x/);
    expect(screen.getAllByTestId('route-terrain-profile-planned-negative').length).toBeGreaterThan(0);
    expect(screen.getByTestId('route-terrain-profile-negative-legend').textContent).toContain('計画高度が地形より低い');
    expect(screen.getAllByTestId('route-terrain-profile-unknown')).toHaveLength(1);
    expect(screen.getByTestId('route-terrain-profile-max-marker')).toBeTruthy();
  });

  it('警告枠（一部未判定）の中、数字の下に断面図を出す。固定配置にしない', () => {
    const summary = summarizeRouteClearanceTerrain(profile);
    render(
      <FlightViewerClearanceNotice status="partial" summary={summary} profile={profile} thresholdFt={1000} />,
    );
    const box = screen.getByTestId('flight-viewer-clearance-partial');
    expect(box.querySelector('[data-testid="route-terrain-profile-chart"]')).toBeTruthy();
    expect(box.className).not.toMatch(/\bfixed\b|\bsticky\b|\babsolute\b/);
    expect(box.textContent).toContain('計画高度が地形より低い区間を赤く');
    expect(screen.getByTestId('flight-viewer-clearance-max-distance').textContent).toContain('10.0 nm');
  });
});
