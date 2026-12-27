import { Dialog, Transition } from '@headlessui/react';
import React, { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import type { PlanningMode } from '../../../../lib/planningAnalytics';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../../../components/ui/DropdownMenu';
import { aircraftPresets, getAircraftPreset } from '../../../../data/aircraftPresets';
import { AircraftPreset, AirportGroupOption, AirportOption, FlightPlan, NavaidOption, SegmentOverride, WaypointOption } from '../../../../types/index';
import { groupBy } from '../../../../utils';
import { AirspaceDataset, findAirspaceFrequency } from '../../../../utils/airspace';
import { downloadPlanDocument, fromPlanDocument, toPlanDocument } from '../../../../utils/planDocument';
import { persistFlightPlanDraft } from '../../flightPlanDraft';
import { downloadTextFile } from '../../export/download';
import { exportFlightPlanToCsv } from '../../export/exportCsv';
import { exportFlightPlanToGpx } from '../../export/exportGpx';
import { exportFlightPlanToKml } from '../../export/exportKml';
import type { FlightTrack } from '../../tracks/types';
import { applyNavLogToPlan, computeNavLog } from '../../nav/computeNavLog';
import { collectNavPoints, segmentOverrideKey } from '../../nav/navPoints';
import { useRouteWinds } from '../../nav/useRouteWinds';
import { PreflightBriefingPanel } from '../briefing/PreflightBriefingPanel';
import { PreflightCheckList } from '../briefing/PreflightCheckList';
import { AircraftPerformancePanel } from './AircraftPerformancePanel';
import FlightParameters from './FlightParameters';
import { FlightSummary } from './FlightSummary';
import { PlanningCard } from './PlanningCard';
import PlanPrintView from './PlanPrintView';
import RoutePlanning from './RoutePlanning';
import { trackPlanningNavlogReady } from '../../../../lib/planningAnalytics';
import {
  planningTabPrintWrapperClass,
  planningTabRootGridClass,
  type PlanningPanelLayout,
} from '../../planningPanelLayout';
import { flightPlanToWaypoint3D } from './flightViewer3d/flightPlanToWaypoint3D';
import { buildClearanceProfileRouteKey } from './flightViewer3d/clearanceProfileRouteKey';
import {
  stabilizeFlightPlanForClearance,
  type StableFlightPlanCache,
} from './flightViewer3d/planning3dFlightPlanStable';
import { PlanningFlightViewer3DPanel } from './flightViewer3d/PlanningFlightViewer3DPanel';
import { preloadFlightViewer3DModule } from './flightViewer3d/flightViewer3dLazy';
import { useFlightViewer3dProUser } from '../../hooks/useFlightViewer3dProUser';
import { useRouteClearanceCheck } from '../../briefing/useRouteClearanceCheck';
import { Planning3dClearanceHeaderBadge } from './flightViewer3d/Planning3dClearanceHeaderBadge';
import { mergeWaypointSearchOptions } from '../../userWaypoints/mergeWaypointSearchOptions';
import { useUserSavedWaypoints } from '../../userWaypoints/useUserSavedWaypoints';
import { PlanningGuidedFlow, resolvePlanningGuideStep } from '../PlanningGuidedFlow';
import { JST_TIME_ZONE } from '@/utils/flightTime';

interface PlanningTabProps {
  layout?: PlanningPanelLayout;
  mode?: PlanningMode;
  flightPlan: FlightPlan;
  setFlightPlan: React.Dispatch<React.SetStateAction<FlightPlan>>;
  tracks: FlightTrack[];
  setTracks: React.Dispatch<React.SetStateAction<FlightTrack[]>>;
  currentTrackTime: number | null;
  setCurrentTrackTime: React.Dispatch<React.SetStateAction<number | null>>;
  onClearLocalDraft: () => void;
  lastSavedAt?: Date | null;
}

/**
 * Planning Tab コンポーネント
 * フライトプランの入力と計算結果の表示を行うメインコンポーネント
 */
const DRAFT_NOTICE_DISMISS_KEY = 'fa-plan-draft-notice-dismissed-v1';

const PlanningTab: React.FC<PlanningTabProps> = ({
  layout = 'full',
  mode = 'plan',
  flightPlan,
  setFlightPlan,
  tracks: _tracks,
  setTracks: _setTracks,
  currentTrackTime: _currentTrackTime,
  setCurrentTrackTime: _setCurrentTrackTime,
  onClearLocalDraft,
  lastSavedAt = null,
}) => {
  const navigate = useNavigate();
  const [, setSearchParams] = useSearchParams();
  const isSplitLayout = layout === 'split';
  const isLearn = mode === 'learn';
  const isPlan = mode === 'plan';
  const isBrief = mode === 'brief';
  const showSetup = isPlan;
  const showRouteEditor = isLearn || isPlan;
  const showBriefingCollapsed = isPlan;
  const routeReady = Boolean(flightPlan.departure && flightPlan.arrival);
  const isFlightViewer3dProUser = useFlightViewer3dProUser();
  // 3D rebuild はルート幾何に効くフィールドのみ（燃料・天候等の変更で再生をリセットしない）
  const waypoint3d = useMemo(
    () => flightPlanToWaypoint3D(flightPlan),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: route geometry fields only
    [
      flightPlan.departure,
      flightPlan.arrival,
      flightPlan.waypoints,
      flightPlan.routeSegments,
      flightPlan.altitude,
      flightPlan.speed,
      flightPlan.groundElevationFt,
    ],
  );

  useEffect(() => {
    if (isPlan || isBrief) {
      preloadFlightViewer3DModule();
    }
  }, [isPlan, isBrief]);

  const switchToBriefMode = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('mode', 'brief');
      return next;
    }, { replace: true });
  };
  const [airportOptions, setAirportOptions] = React.useState<AirportGroupOption[]>([]);
  const [navaidOptions, setNavaidOptions] = React.useState<NavaidOption[]>([]);
  const [catalogWaypointOptions, setCatalogWaypointOptions] = React.useState<WaypointOption[]>([]);
  const userSavedWaypoints = useUserSavedWaypoints();
  const waypointOptions = useMemo(
    () => mergeWaypointSearchOptions(catalogWaypointOptions, userSavedWaypoints.rows),
    [catalogWaypointOptions, userSavedWaypoints.rows],
  );
  const [airspaceDatasets, setAirspaceDatasets] = React.useState<Array<{ id: string; data: AirspaceDataset | null }>>([
    { id: 'ACC_Sector_High', data: null },
    { id: 'ACC_Sector_Low', data: null },
    { id: 'RAPCON', data: null },
  ]);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [printRequested, setPrintRequested] = React.useState(false);
  const [clearDraftOpen, setClearDraftOpen] = useState(false);
  const [draftNoticeVisible, setDraftNoticeVisible] = useState(() => {
    try {
      return sessionStorage.getItem(DRAFT_NOTICE_DISMISS_KEY) !== '1';
    } catch {
      return false;
    }
  });

  const openAirspace3d = () => {
    persistFlightPlanDraft(flightPlan);
    navigate('/explore/airspace-3d');
  };

  const dismissDraftNotice = () => {
    try {
      sessionStorage.setItem(DRAFT_NOTICE_DISMISS_KEY, '1');
    } catch {
      /* ignore */
    }
    setDraftNoticeVisible(false);
  };

  const selectedPreset = getAircraftPreset(flightPlan.aircraftId) || aircraftPresets[0];

  const handleAircraftChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const nextId = event.target.value || undefined;
    const preset = getAircraftPreset(nextId);
    if (preset) {
      setFlightPlan((prev: FlightPlan) => ({
        ...prev,
        aircraftId: preset.id,
        cruiseFuelFlowLbPerHr: preset.cruiseFuelFlowLbPerHr,
        taxiFuelLb: preset.taxiFuelLb,
        reserveFuelLb: preset.reserveFuelLb,
        initialFuelLb: prev.initialFuelLb ?? preset.defaultInitialFuelLb,
        alternateFuelLb: preset.alternateFuelLb,
      }));
    } else {
      setFlightPlan((prev: FlightPlan) => ({ ...prev, aircraftId: undefined }));
    }
  };

  const handleInitialFuelChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseFloat(event.target.value);
    setFlightPlan((prev: FlightPlan) => ({
      ...prev,
      initialFuelLb: Number.isFinite(value) ? value : prev.initialFuelLb,
    }));
  };

  const handleExport = () => {
    downloadPlanDocument(toPlanDocument(flightPlan));
  };

  const handleExportRouteGpx = () => {
    downloadTextFile(exportFlightPlanToGpx(flightPlan), `flight-route-${Date.now()}.gpx`, 'application/gpx+xml');
  };

  const handleExportRouteKml = () => {
    downloadTextFile(exportFlightPlanToKml(flightPlan), `flight-route-${Date.now()}.kml`, 'application/vnd.google-earth.kml+xml');
  };

  const handleExportRouteCsv = () => {
    downloadTextFile(exportFlightPlanToCsv(flightPlan), `flight-route-${Date.now()}.csv`, 'text/csv');
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const imported = fromPlanDocument(json);
      if (imported) {
        setFlightPlan((prev: FlightPlan) => ({
          ...prev,
          ...imported,
        }));
      } else {
        console.error('インポート失敗: スキーマ不一致または内容が無効です');
      }
    } catch (error) {
      console.error('インポート処理に失敗しました', error);
    } finally {
      event.target.value = '';
    }
  };

  const handlePrint = () => {
    setPrintRequested(true);
  };

  // 空港データを取得するuseEffect
  React.useEffect(() => {
    const fetchAirports = async () => {
      try {
        const response = await fetch('/geojson/Airports.geojson');
        const geojsonData = await response.json();
        const airportList = geojsonData.features.map((feature: { properties: { id: string; name1: string; type: string }; geometry: { coordinates: [number, number] } }) => ({
          value: feature.properties.id,
          label: `${feature.properties.name1} (${feature.properties.id})`,
          name: feature.properties.name1,
          type: feature.properties.type as 'civilian' | 'military' | 'joint',
          latitude: feature.geometry.coordinates[1],
          longitude: feature.geometry.coordinates[0],
          // GeoJSONのpropertiesを含める
          properties: { ...feature.properties },
        }));

        // 空港タイプでグループ化
        const groupedAirports = Object.entries(groupBy(airportList, 'type')).map(([type, options]) => ({
          label: type,
          options: options as AirportOption[],
        }));
        setAirportOptions(groupedAirports);
      } catch (error) {
        console.error("空港データの読み込みに失敗しました", error);
      }
    };

    // NAVAIDデータを取得するuseEffect
    const fetchNavaids = async () => {
      try {
        const response = await fetch('/geojson/Navaids.geojson');
        const geojsonData = await response.json();
        const navaidList = geojsonData.features.map((feature: { properties: { id: string; name1: string; name2: string; type: string; ch?: string }; geometry: { coordinates: [number, number] } }) => ({
          value: feature.properties.id,
          label: `${feature.properties.name1}(${feature.properties.name2})(${feature.properties.id})`,
          name: feature.properties.name1,
          type: feature.properties.type as 'VOR' | 'TACAN' | 'VORTAC',
          latitude: feature.geometry.coordinates[1],
          longitude: feature.geometry.coordinates[0],
          ch: feature.properties.ch,
          frequency: feature.properties.ch,
        }));
        setNavaidOptions(navaidList);
      } catch (error) {
        console.error("Navaidsデータの読み込みに失敗しました", error);
      }
    };

    // Waypointsデータを取得するuseEffect
    const fetchWaypoints = async () => {
      try {
        const response = await fetch('/geojson/Waypoints.json');
        const geojsonData = await response.json();
        const waypointList = geojsonData.features.map((feature: { properties: { id: string; name1: string; type: string }; geometry: { coordinates: [number, number] } }) => ({
          value: feature.properties.id,
          label: `${feature.properties.id} - ${feature.properties.name1}`,
          name: feature.properties.name1,
          type: feature.properties.type,
          latitude: feature.geometry.coordinates[1],
          longitude: feature.geometry.coordinates[0],
        }));
        setCatalogWaypointOptions(waypointList);
      } catch (error) {
        console.error("Waypointsデータの読み込みに失敗しました", error);
      }
    };

    fetchAirports();
    fetchNavaids();
    fetchWaypoints();
  }, []);

  // 空域GeoJSONをロード
  React.useEffect(() => {
    const targets: Array<{ id: string; path: string }> = [
      { id: 'ACC_Sector_High', path: '/geojson/ACC_Sector_High.geojson' },
      { id: 'ACC_Sector_Low', path: '/geojson/ACC_Sector_Low.geojson' },
      { id: 'RAPCON', path: '/geojson/RAPCON.geojson' },
    ];

    targets.forEach(async (target) => {
      try {
        const res = await fetch(target.path);
        const data = await res.json();
        setAirspaceDatasets((prev) =>
          prev.map((p) => (p.id === target.id ? { ...p, data } : p))
        );
      } catch (error) {
        console.error(`${target.id} の読み込みに失敗しました`, error);
      }
    });
  }, []);

  const navPoints = React.useMemo(
    () =>
      collectNavPoints({
        departure: flightPlan.departure,
        arrival: flightPlan.arrival,
        waypoints: flightPlan.waypoints,
        groundElevationFt: flightPlan.groundElevationFt,
      }),
    [flightPlan.departure, flightPlan.arrival, flightPlan.waypoints, flightPlan.groundElevationFt],
  );

  const flightPlan3dStableRef = React.useRef<StableFlightPlanCache>(null);
  const flightPlanFor3dViewer = React.useMemo(() => {
    if (navPoints.length < 2 || flightPlan.routeSegments.length === 0) {
      flightPlan3dStableRef.current = null;
      return null;
    }
    const routeKey = buildClearanceProfileRouteKey(flightPlan);
    if (!routeKey) {
      flightPlan3dStableRef.current = null;
      return null;
    }
    const stabilized = stabilizeFlightPlanForClearance(
      flightPlan,
      routeKey,
      flightPlan3dStableRef.current,
    );
    flightPlan3dStableRef.current = stabilized.cache;
    return stabilized.plan;
  }, [flightPlan, navPoints.length, flightPlan.routeSegments.length]);

  const routeClearanceCheck = useRouteClearanceCheck(
    flightPlanFor3dViewer,
    (isPlan || isBrief) && flightPlanFor3dViewer !== null,
  );

  const [flightViewer3dOpen, setFlightViewer3dOpen] = useState(false);
  const [pendingClearanceScroll, setPendingClearanceScroll] = useState(false);

  const openTerrainClearanceIn3d = useCallback(() => {
    setFlightViewer3dOpen(true);
    setPendingClearanceScroll(true);
  }, []);

  useEffect(() => {
    if (!pendingClearanceScroll || !flightViewer3dOpen) return undefined;
    const timer = window.setTimeout(() => {
      document
        .getElementById('planning-flight-viewer-3d-card')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.setTimeout(() => {
        document
          .getElementById('flight-viewer-terrain-clearance-anchor')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 300);
      setPendingClearanceScroll(false);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [pendingClearanceScroll, flightViewer3dOpen]);

  const { winds } = useRouteWinds(flightPlan, navPoints);

  const frequencies = React.useMemo(() => {
    return navPoints.slice(0, -1).map((from, i) => {
      const to = navPoints[i + 1];
      const midLat = (from.latitude + to.latitude) / 2;
      const midLon = (from.longitude + to.longitude) / 2;
      const hit = findAirspaceFrequency([midLon, midLat], airspaceDatasets);
      return { frequency: hit?.frequency, frequencySourceId: hit?.sourceId };
    });
  }, [navPoints, airspaceDatasets]);

  const navLog = React.useMemo(
    () =>
      computeNavLog({
        plan: {
          speed: flightPlan.speed,
          altitude: flightPlan.altitude,
          departureTime: flightPlan.departureTime,
          groundTempC: flightPlan.groundTempC,
          groundElevationFt: flightPlan.groundElevationFt,
          segmentOverrides: flightPlan.segmentOverrides,
          aircraftId: flightPlan.aircraftId,
          initialFuelLb: flightPlan.initialFuelLb,
          taxiFuelLb: flightPlan.taxiFuelLb,
          reserveFuelLb: flightPlan.reserveFuelLb,
          cruiseFuelFlowLbPerHr: flightPlan.cruiseFuelFlowLbPerHr,
          alternateFuelLb: flightPlan.alternateFuelLb,
          performanceOverrides: flightPlan.performanceOverrides,
          descentMode: flightPlan.descentMode,
        },
        points: navPoints,
        winds,
        frequencies,
        preset: selectedPreset,
        includeVerticalProfile: true,
      }),
    [
      navPoints,
      winds,
      frequencies,
      selectedPreset,
      flightPlan.speed,
      flightPlan.altitude,
      flightPlan.departureTime,
      flightPlan.groundTempC,
      flightPlan.groundElevationFt,
      flightPlan.segmentOverrides,
      flightPlan.aircraftId,
      flightPlan.initialFuelLb,
      flightPlan.taxiFuelLb,
      flightPlan.reserveFuelLb,
      flightPlan.cruiseFuelFlowLbPerHr,
      flightPlan.alternateFuelLb,
      flightPlan.performanceOverrides,
      flightPlan.descentMode,
    ],
  );

  React.useEffect(() => {
    setFlightPlan((prev) => {
      const next = applyNavLogToPlan(prev, navLog);
      if (
        prev.ete === next.ete &&
        prev.eta === next.eta &&
        prev.totalDistance === next.totalDistance &&
        prev.tas === next.tas &&
        prev.totalFuelUsedLb === next.totalFuelUsedLb &&
        prev.routeSegments.length === next.routeSegments.length &&
        prev.routeSegments.every((s, i) => {
          const n = next.routeSegments[i];
          return s.from === n.from && s.to === n.to && s.eta === n.eta && s.speed === n.speed && s.altitude === n.altitude && s.targetAltitudeFt === n.targetAltitudeFt;
        })
      ) {
        return prev;
      }
      return next;
    });
  }, [navLog, setFlightPlan]);

  const navlogReadyTrackedRef = React.useRef(false);
  React.useEffect(() => {
    if (navlogReadyTrackedRef.current) return;
    if (
      flightPlan.departure &&
      flightPlan.arrival &&
      navLog.segments.length > 0
    ) {
      navlogReadyTrackedRef.current = true;
      trackPlanningNavlogReady();
    }
  }, [flightPlan.departure, flightPlan.arrival, navLog.segments.length]);

  const handleSegmentOverrideChange = React.useCallback(
    (from: string, to: string, patch: Partial<SegmentOverride>) => {
      const key = segmentOverrideKey(from, to);
      setFlightPlan((prev) => ({
        ...prev,
        segmentOverrides: {
          ...prev.segmentOverrides,
          [key]: { ...prev.segmentOverrides?.[key], ...patch },
        },
      }));
    },
    [setFlightPlan],
  );

  // 印刷要求があれば、ルートセグメントが揃った後に印刷を開始
  React.useEffect(() => {
    if (!printRequested) return;

    // ルートが未構成でも印刷は可能だが、最低1回描画が走ってから開く
    const ready = Array.isArray(flightPlan.routeSegments);
    if (!ready) return;

    const raf1 = requestAnimationFrame(() => {
      const raf2 = requestAnimationFrame(() => {
        window.print();
        setPrintRequested(false);
      });
      return () => cancelAnimationFrame(raf2);
    });
    return () => cancelAnimationFrame(raf1);
  }, [printRequested, flightPlan.routeSegments]);

  const planningGuideStep = resolvePlanningGuideStep(routeReady, navLog.segments.length);

  const emptyStateBanner = !routeReady && (isLearn || isPlan) ? (
    <div
      className="rounded-md border border-whiskyPapa-yellow/40 bg-whiskyPapa-yellow/10 px-4 py-3 text-sm text-gray-100"
      role="status"
    >
      <p className="font-medium text-whiskyPapa-yellow">まず出発地と到着地を選びましょう</p>
      <p className="mt-1 text-xs text-gray-300">出発・到着を選ぶと NavLog が生成されます。</p>
    </div>
  ) : null;

  const learnArticleLink = isLearn ? (
    <p className="text-xs text-gray-400">
      航法の理論は{' '}
      <Link to="/articles/cpl-hub-navigation" className="text-whiskyPapa-yellow underline hover:text-whiskyPapa-yellow/80">
        CPL 空中航法ハブ
      </Link>
      {' '}から読めます。Planning 学習モードで計算を試してください。
    </p>
  ) : null;

  return (
    <div className={planningTabRootGridClass(layout)}>
      {isBrief && (
        <div className="col-span-full space-y-3 sm:space-y-4">
          <PlanningCard title="出発前チェック" defaultOpen>
            <PreflightCheckList
              flightPlan={flightPlan}
              clearancePlan={flightPlanFor3dViewer}
              clearanceState={routeClearanceCheck}
              airspaceDatasets={airspaceDatasets}
            />
          </PlanningCard>
          <PlanningCard title="ブリーフィング" defaultOpen>
            <PreflightBriefingPanel flightPlan={flightPlan} layout={layout} embedded />
          </PlanningCard>
          {routeReady && (
            <div className="flex flex-wrap gap-2 print-hide">
              <button
                type="button"
                onClick={handlePrint}
                className="min-h-[44px] inline-flex items-center justify-center px-3 py-2 bg-whiskyPapa-yellow/20 hover:bg-whiskyPapa-yellow/30 text-white text-sm rounded border border-whiskyPapa-yellow/40"
              >
                印刷
              </button>
              <button
                type="button"
                onClick={openAirspace3d}
                className="min-h-[44px] inline-flex items-center justify-center px-3 py-2 text-sm rounded border border-whiskyPapa-yellow/30 text-whiskyPapa-yellow hover:bg-whiskyPapa-yellow/10"
              >
                3D 空域を見る
              </button>
            </div>
          )}
        </div>
      )}

      <div className={isSplitLayout ? 'space-y-3 sm:space-y-4 md:space-y-6' : 'lg:col-span-3 space-y-3 sm:space-y-4 md:space-y-6'}>
        {isPlan && (
          <PlanningGuidedFlow activeStep={planningGuideStep} />
        )}
        {showSetup && (
        <PlanningCard title="基本設定（Setup）" defaultOpen={false}>
        <div className="flex flex-col gap-3 print-hide">
          {draftNoticeVisible && (
            <div
              className="flex flex-wrap items-start gap-2 rounded-md border border-whiskyPapa-yellow/30 bg-whiskyPapa-black/80 px-3 py-2 sm:text-xs text-gray-200"
              role="status"
            >
              <span className="flex-1 min-w-[200px]">
                ブラウザのローカル領域に下書きを自動保存しています（同一端末・同一ブラウザのみ）。
              </span>
              <button
                type="button"
                onClick={dismissDraftNotice}
                className="shrink-0 min-h-[44px] min-w-[44px] px-3 rounded border border-whiskyPapa-yellow/40 text-whiskyPapa-yellow hover:bg-whiskyPapa-yellow/10 text-sm"
              >
                閉じる
              </button>
            </div>
          )}
          <div
            className={
              isSplitLayout
                ? 'flex flex-col gap-3'
                : 'flex flex-col lg:flex-row lg:items-end gap-3'
            }
          >
            <div className="flex-1 min-w-0 sm:min-w-[180px]">
              <label className="block text-xs sm:text-sm font-medium text-white mb-1">機体プリセット</label>
              <select
                value={selectedPreset?.id ?? ''}
                onChange={handleAircraftChange}
                className="w-full min-h-[44px] bg-whiskyPapa-black-dark border border-whiskyPapa-yellow/30 rounded px-2 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-whiskyPapa-yellow"
              >
                <option value="">未選択</option>
                {aircraftPresets.map((preset: AircraftPreset) => (
                  <option key={preset.id} value={preset.id}>{preset.name}</option>
                ))}
              </select>
              <div className="mt-1 text-gray-300">
                巡航FF: {flightPlan.performanceOverrides?.cruiseFuelFlowLbPerHr ?? flightPlan.cruiseFuelFlowLbPerHr ?? selectedPreset?.cruiseFuelFlowLbPerHr ?? '--'} lb/hr / 予備: {flightPlan.reserveFuelLb ?? selectedPreset?.reserveFuelLb ?? '--'} lb / タキシー: {flightPlan.taxiFuelLb ?? selectedPreset?.taxiFuelLb ?? '--'} lb（下の「機体性能」で変更できます）
              </div>
            </div>
            <div className={isSplitLayout ? 'w-full' : 'w-full lg:w-48'}>
              <label className="block text-xs sm:text-sm font-medium text-white mb-1">初期燃料 (lb)</label>
              <input
                type="number"
                value={flightPlan.initialFuelLb ?? selectedPreset?.defaultInitialFuelLb ?? 0}
                onChange={handleInitialFuelChange}
                className="w-full min-h-[44px] bg-whiskyPapa-black-dark border border-whiskyPapa-yellow/30 rounded px-2 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-whiskyPapa-yellow"
              />
            </div>
            <div
              className={
                isSplitLayout
                  ? 'flex flex-wrap items-center gap-2 w-full'
                  : 'flex flex-wrap items-center gap-2 w-full lg:flex-1 lg:justify-end'
              }
            >
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded border border-whiskyPapa-yellow/30 bg-gray-800 px-3 py-2 text-sm text-white hover:bg-gray-700"
                  >
                    ファイル
                    <span className="text-gray-400" aria-hidden>
                      ▼
                    </span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" sideOffset={6}>
                  <DropdownMenuItem onSelect={() => handleExport()}>JSON を書き出す</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => handleImportClick()}>JSON を読み込む</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => handleExportRouteGpx()}>計画ルートを GPX 出力</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => handleExportRouteKml()}>計画ルートを KML 出力</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => handleExportRouteCsv()}>計画ルートを CSV 出力</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => setClearDraftOpen(true)}
                    className="text-red-300 focus:text-red-200"
                  >
                    下書き消去…
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <button
                type="button"
                onClick={handlePrint}
                className="min-h-[44px] inline-flex items-center justify-center px-3 py-2 bg-whiskyPapa-yellow/20 hover:bg-whiskyPapa-yellow/30 text-white text-sm rounded border border-whiskyPapa-yellow/40"
              >
                印刷
              </button>
              {lastSavedAt ? (
                <span className="sm:text-xs text-gray-400 whitespace-nowrap self-center">
                  最終保存{' '}
                  {lastSavedAt.toLocaleTimeString('ja-JP', {
                    timeZone: JST_TIME_ZONE,
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
              ) : null}
              <input
                type="file"
                accept="application/json"
                ref={fileInputRef}
                className="hidden"
                onChange={handleImportFile}
              />
            </div>
          </div>
          <FlightParameters layout={layout} flightPlan={flightPlan} setFlightPlan={setFlightPlan} variant="setup" />
          <details className="mt-4 rounded border border-whiskyPapa-yellow/20">
            <summary className="min-h-[44px] cursor-pointer list-none px-3 py-2 text-xs font-medium text-whiskyPapa-yellow sm:text-sm">
              機体性能（上昇・降下・巡航・燃料）を編集
            </summary>
            <div className="border-t border-whiskyPapa-yellow/10 p-3">
              <AircraftPerformancePanel
                flightPlan={flightPlan}
                setFlightPlan={setFlightPlan}
                preset={selectedPreset}
              />
            </div>
          </details>
        </div>
        </PlanningCard>
        )}

        <Transition appear show={clearDraftOpen} as={Fragment}>
          <Dialog as="div" className="relative z-[300]" onClose={() => setClearDraftOpen(false)}>
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-200"
              enterFrom="opacity-0"
              enterTo="opacity-100"
              leave="ease-in duration-150"
              leaveFrom="opacity-100"
              leaveTo="opacity-0"
            >
              <div className="fixed inset-0 bg-black/60" aria-hidden />
            </Transition.Child>
            <div className="fixed inset-0 overflow-y-auto">
              <div className="flex min-h-full items-center justify-center p-4">
                <Transition.Child
                  as={Fragment}
                  enter="ease-out duration-200"
                  enterFrom="opacity-0 scale-95"
                  enterTo="opacity-100 scale-100"
                  leave="ease-in duration-150"
                  leaveFrom="opacity-100 scale-100"
                  leaveTo="opacity-0 scale-95"
                >
                  <Dialog.Panel className="w-full max-w-md rounded-lg border border-whiskyPapa-yellow/30 bg-whiskyPapa-black-dark p-5 text-white shadow-xl">
                    <Dialog.Title className="text-lg font-semibold text-whiskyPapa-yellow">
                      下書きを消去しますか？
                    </Dialog.Title>
                    <p className="mt-2 text-sm text-gray-300">
                      計画内容とブラウザに保存した下書きが初期状態に戻ります。この操作は取り消せません。
                    </p>
                    <div className="mt-6 flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setClearDraftOpen(false)}
                        className="min-h-[44px] min-w-[88px] rounded border border-whiskyPapa-yellow/30 px-4 py-2 text-sm hover:bg-whiskyPapa-yellow/10"
                      >
                        キャンセル
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClearLocalDraft();
                          setClearDraftOpen(false);
                        }}
                        className="min-h-[44px] min-w-[88px] rounded border border-red-500/50 bg-red-900/50 px-4 py-2 text-sm text-white hover:bg-red-900/70"
                      >
                        消去
                      </button>
                    </div>
                  </Dialog.Panel>
                </Transition.Child>
              </div>
            </div>
          </Dialog>
        </Transition>
      </div>

      <div className={isSplitLayout ? 'space-y-3 min-w-0' : 'lg:col-span-3 space-y-3'}>
        {emptyStateBanner}
        {learnArticleLink}

        {showRouteEditor && (
        <PlanningCard title="ルート" defaultOpen={true}>
          <FlightParameters layout={layout} flightPlan={flightPlan} setFlightPlan={setFlightPlan} variant="route" />
          <div className="mt-4">
            <RoutePlanning
              layout={layout}
              flightPlan={flightPlan}
              setFlightPlan={setFlightPlan}
              airportOptions={airportOptions}
              navaidOptions={navaidOptions}
              waypointOptions={waypointOptions}
              userSavedWaypoints={userSavedWaypoints.rows}
              isAuthenticated={userSavedWaypoints.isAuthenticated}
              userSavedError={userSavedWaypoints.lastError}
              onSaveUserPoint={async (input) => {
                const result = await userSavedWaypoints.savePoint(input);
                return { error: result.error };
              }}
              onDeleteUserSaved={userSavedWaypoints.removePoint}
              onRenameUserSaved={userSavedWaypoints.renamePoint}
            />
          </div>
        </PlanningCard>
        )}

        {isPlan && (
          <PlanningCard title="出発前チェック" defaultOpen>
            <PreflightCheckList
              flightPlan={flightPlan}
              clearancePlan={flightPlanFor3dViewer}
              clearanceState={routeClearanceCheck}
              airspaceDatasets={airspaceDatasets}
            />
          </PlanningCard>
        )}

        {isBrief && routeReady && (
          <PlanningCard title="ルート概要">
            <p className="text-sm text-gray-200">
              {flightPlan.departure?.label ?? flightPlan.departure?.value} →{' '}
              {flightPlan.arrival?.label ?? flightPlan.arrival?.value}
              {flightPlan.waypoints && flightPlan.waypoints.length > 0
                ? `（経由 ${flightPlan.waypoints.length} 点）`
                : ''}
            </p>
          </PlanningCard>
        )}

        {(isPlan || isBrief) && (
          <PlanningCard
            id="planning-flight-viewer-3d-card"
            title="3D ルートプレビュー"
            open={flightViewer3dOpen}
            onOpenChange={setFlightViewer3dOpen}
            defaultOpen={false}
            mountChildrenWhenClosed={false}
            headerRight={
              <Planning3dClearanceHeaderBadge clearanceState={routeClearanceCheck} />
            }
          >
            <p className="mb-2 text-xs text-gray-400 print-hide">
              計画ルートを 3D で確認します（教育用・地形は簡略表示）。ルート未設定時は福岡 VFR デモを表示します。
            </p>
            <PlanningFlightViewer3DPanel
              waypoints={waypoint3d ?? []}
              routeSegments={flightPlan.routeSegments}
              isProUser={isFlightViewer3dProUser}
              flightPlan={flightPlanFor3dViewer}
            />
          </PlanningCard>
        )}

        {(isLearn || isPlan || isBrief) && (
        <PlanningCard title="航法ログ（NavLog）" defaultOpen={true}>
          <FlightSummary
            layout={layout}
            flightPlan={flightPlan}
            fuelBelowReserve={navLog.fuelBelowReserve}
            aboveServiceCeiling={navLog.aboveServiceCeiling}
            aboveMaxFuel={navLog.aboveMaxFuel}
            onSegmentOverrideChange={isBrief ? undefined : handleSegmentOverrideChange}
            onOpenAirspace3d={openAirspace3d}
            onOpenTerrainClearanceIn3d={isBrief ? undefined : openTerrainClearanceIn3d}
          />
        </PlanningCard>
        )}

        {showBriefingCollapsed && (
        <PlanningCard title="ブリーフィング（Briefing）" defaultOpen={false}>
          <p className="mb-2 text-xs text-gray-400 print-hide">
            出発前の METAR/TAF・NOTAM はブリーフィングモードで確認できます。
            <button
              type="button"
              onClick={switchToBriefMode}
              className="ml-1 text-whiskyPapa-yellow underline hover:text-whiskyPapa-yellow/80"
            >
              ブリーフィングへ
            </button>
          </p>
          <PreflightBriefingPanel flightPlan={flightPlan} layout={layout} embedded />
        </PlanningCard>
        )}
      </div>

      {/* 印刷専用ビュー（画面では非表示、印刷時のみ表示） */}
      <div className={planningTabPrintWrapperClass(layout)}>
        <PlanPrintView flightPlan={flightPlan} />
      </div>
    </div>
  );
};

export default PlanningTab;
