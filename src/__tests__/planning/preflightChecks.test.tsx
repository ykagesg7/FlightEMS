import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, renderHook, screen } from '@testing-library/react';
import type { FeatureCollection, Geometry } from 'geojson';
import {
  buildAirspaceCheckItems,
  buildClearanceCheckItems,
  buildNotamCheckItems,
  buildWeatherCheckItems,
  findRouteAirspaceCrossings,
  summarizePreflightChecks,
} from '../../pages/planning/briefing/preflightChecks';
import { PreflightCheckSummaryView } from '../../pages/planning/components/briefing/PreflightCheckList';
import {
  ROUTE_CLEARANCE_PROFILE_TIMEOUT_MS,
  loadRouteClearanceProfileForViewer,
} from '../../pages/planning/components/flight/flightViewer3d/routeClearanceProfileLoad';
import {
  GsiDemTileCache,
  resetSharedGsiDemTileCacheForTests,
} from '../../pages/planning/components/flight/flightViewer3d/gsiDemTileCache';
import {
  resetRouteTerrainInFlightFetchesForTests,
  type RouteTerrainProfilePoint,
} from '../../pages/planning/components/flight/flightViewer3d/routeTerrainProfile';
import type { AirportWeatherSnapshot } from '../../pages/planning/briefing/preflightAviationWeather';
import type { AirportNotamBriefingSnapshot } from '../../pages/planning/briefing/preflightNotamBriefing';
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

function wx(partial: Partial<AirportWeatherSnapshot>): AirportWeatherSnapshot {
  return {
    icao: 'RJNK',
    label: '小松',
    role: 'arrival',
    loading: false,
    error: null,
    fetchedAtIso: null,
    fltCat: null,
    metarPreview: null,
    metarFull: null,
    tafPreview: null,
    tafFull: null,
    ...partial,
  };
}

function notam(partial: Partial<AirportNotamBriefingSnapshot>): AirportNotamBriefingSnapshot {
  return {
    icao: 'RJAF',
    label: '松本',
    role: 'departure',
    loading: false,
    error: null,
    fetchedAtIso: null,
    currentCount: 0,
    futureCount: 0,
    peekSummary: '',
    highlights: [],
    ...partial,
  };
}

describe('余裕の行（問題＝差がマイナスだけ）', () => {
  it('判定中・未判定は 0 件と混同しない', () => {
    expect(buildClearanceCheckItems({ status: 'loading', profile: null })[0]!.severity).toBe('pending');
    expect(buildClearanceCheckItems({ status: 'unavailable', profile: null })[0]!.severity).toBe('unjudged');
    expect(buildClearanceCheckItems({ status: 'idle', profile: null })[0]!.severity).toBe('unjudged');
  });

  it('差 +500 ft は問題にも注意にもしない（注意の境目は未決定）', () => {
    const items = buildClearanceCheckItems({ status: 'ready', profile: [pt(0, 3000, 1000), pt(5, 3000, 2500)] });
    expect(items.map((i) => i.severity)).toEqual(['ok']);
  });

  it('差がマイナスの区間があれば問題1件、いちばん小さい差と距離を出す', () => {
    const items = buildClearanceCheckItems({
      status: 'ready',
      profile: [pt(0, 3000, 1000), pt(5, 3000, 4000), pt(10, 3000, 7262), pt(15, 3000, 1000)],
    });
    expect(items).toHaveLength(1);
    expect(items[0]!.severity).toBe('problem');
    expect(items[0]!.detail).toContain('−4,262 ft');
  });
});

describe('MBE→KMC（実際の座標）・3000 ft', () => {
  const plan = mbeKmcPlan3000ft();

  beforeEach(() => {
    vi.restoreAllMocks();
    resetSharedGsiDemTileCacheForTests();
    resetRouteTerrainInFlightFetchesForTests();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('遅いタイル（fake timer）：25 秒で打ち切っても、問題1件＋一部未判定を出す', async () => {
    vi.useFakeTimers();
    const high = encodeGsiStyleDemPng(2200);
    const low = encodeGsiStyleDemPng(300);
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

    const summary = summarizePreflightChecks(
      buildClearanceCheckItems({ status: result.terrainStatus, profile: result.profile }),
    );
    expect(summary.problemCount).toBe(1);
    expect(summary.unjudgedCount).toBe(1);
    expect(summary.items[0]!.severity).toBe('problem');
  });

  it('空域：計画高度が高度帯に入る区域だけを、経路順に参考として出す', () => {
    const square = (lon0: number, lon1: number): Geometry => ({
      type: 'Polygon',
      coordinates: [[[lon0, 35.5], [lon1, 35.5], [lon1, 37], [lon0, 37], [lon0, 35.5]]],
    });
    const rapcon: FeatureCollection<Geometry, Record<string, unknown>> = {
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', properties: { Area_ID: '小松-1', Floor: '', Ceiling: '' }, geometry: square(136.3, 136.8) },
        { type: 'Feature', properties: { Area_ID: '高高度だけ', Floor: 'FL200', Ceiling: 'UNL' }, geometry: square(137.0, 137.5) },
      ],
    };
    const crossings = findRouteAirspaceCrossings(plan, [{ id: 'RAPCON', data: rapcon }]);
    expect(crossings.map((c) => c.name)).toEqual(['RAPCON 小松-1']);
    expect(crossings[0]!.bandUnknown).toBe(true);
    const items = buildAirspaceCheckItems({ datasetsLoaded: true, routeReady: true, crossings });
    expect(items[0]!.severity).toBe('reference');
    expect(items[0]!.title).toContain('高度帯の記載なし');
    expect(buildAirspaceCheckItems({ datasetsLoaded: false, routeReady: true, crossings: [] })[0]!.severity).toBe('pending');
  });
});

describe('天気・NOTAM の行（分け方の基準が無いので参考）', () => {
  it('取得中は判定中、エラーは未判定、取れたら参考（件数に数えない）', () => {
    const items = [
      ...buildWeatherCheckItems([wx({ loading: true }), wx({ role: 'departure', icao: 'RJAF', error: 'x' }), wx({ fltCat: '計器飛行方式（IFR）' })]),
      ...buildNotamCheckItems([notam({ currentCount: 3, futureCount: 1 })]),
    ];
    expect(items.map((i) => i.severity)).toEqual(['pending', 'unjudged', 'reference', 'reference']);
    const summary = summarizePreflightChecks(items);
    expect(summary.problemCount).toBe(0);
    expect(summary.cautionCount).toBe(0);
    expect(summary.pendingCount).toBe(1);
    expect(summary.unjudgedCount).toBe(1);
    expect(items[3]!.title).toBe('有効 3 件・予定 1 件');
  });
});

describe('PreflightCheckSummaryView', () => {
  it('問題を先に並べ、判定中があれば件数が確定していないと出す', () => {
    const summary = summarizePreflightChecks([
      ...buildWeatherCheckItems([wx({ loading: true })]),
      ...buildNotamCheckItems([notam({ currentCount: 2 })]),
      ...buildClearanceCheckItems({ status: 'ready', profile: [pt(0, 3000, 1000), pt(5, 3000, 7262), pt(10, 3000, 1000)] }),
    ]);
    render(<PreflightCheckSummaryView summary={summary} />);
    expect(screen.getByTestId('preflight-check-counts').textContent).toContain('問題 1件');
    expect(screen.getByTestId('preflight-check-counts').textContent).toContain('注意 0件');
    expect(screen.getByTestId('preflight-check-pending-count').textContent).toBe('判定中 1項目');
    expect(screen.getByTestId('preflight-check-undecided').textContent).toContain('確定していません');
    const rows = screen.getByTestId('preflight-check-list').querySelectorAll('li');
    expect(rows[0]!.getAttribute('data-testid')).toBe('preflight-check-item-problem');
  });
});

describe('useRouteClearanceCheck（3D を開かずに判定）', () => {
  afterEach(() => {
    vi.doUnmock('../../pages/planning/components/flight/flightViewer3d/routeClearanceProfileLoad');
    vi.resetModules();
  });

  it('判定中 → 一部未判定 と移り、同じルートでは取り直さない', async () => {
    let resolveLoad: (v: unknown) => void = () => {};
    const loadMock = vi.fn(() => new Promise((r) => { resolveLoad = r; }));
    vi.resetModules();
    vi.doMock('../../pages/planning/components/flight/flightViewer3d/routeClearanceProfileLoad', () => ({
      loadRouteClearanceProfileForViewer: loadMock,
      ROUTE_CLEARANCE_SAMPLE_NM: 0.5,
      ROUTE_CLEARANCE_PROFILE_TIMEOUT_MS: 25_000,
    }));
    const { useRouteClearanceCheck } = await import('../../pages/planning/briefing/useRouteClearanceCheck');
    const plan = mbeKmcPlan3000ft();
    const { result, rerender } = renderHook(({ p }) => useRouteClearanceCheck(p, true), {
      initialProps: { p: plan },
    });
    expect(result.current.status).toBe('loading');
    const profile = [pt(0, 3000, 1000), pt(5, 3000, null)];
    await vi.waitFor(() => expect(loadMock).toHaveBeenCalledTimes(1));
    await act(async () => {
      resolveLoad({ terrainStatus: 'partial', profile, reason: 'timeout' });
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(result.current.status).toBe('partial'));
    rerender({ p: { ...plan, eta: '99:99' } });
    expect(loadMock).toHaveBeenCalledTimes(1);
  });
});
