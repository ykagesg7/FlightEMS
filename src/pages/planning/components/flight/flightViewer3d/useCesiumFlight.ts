import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Cartesian2,
  Cartesian3,
  Cesium3DTileset,
  ClockRange,
  Color,
  ColorMaterialProperty,
  EllipsoidTerrainProvider,
  GoogleMaps,
  TerrainProvider,
  JulianDate,
  LabelStyle,
  Matrix4,
  NearFarScalar,
  PolylineDashMaterialProperty,
  UrlTemplateImageryProvider,
  Viewer,
  createGooglePhotorealistic3DTileset,
} from 'cesium';
import '../../../../explore/airspace3d/cesiumBaseUrl';
import {
  buildPlaybackPointsFromWaypoints,
  feetToMeters,
  interpolatePlaybackAtTime,
  smoothedPlaybackHeadingDeg,
  type PlaybackPoint3D,
} from './flightViewer3dMath';
import { canUseGooglePhotorealistic3D } from './googlePhotorealistic3dAccess';
import { GsiDemPngTerrainProvider } from './gsiDemPngTerrainProvider';
import { gsiSeamlessPhotoImageryOptions } from './gsiTileConfig';
import type {
  FlightCameraMode,
  FlightImageryMode,
  FlightPlaybackSpeed,
  FlightViewControls,
  Waypoint3D,
} from './types';
import { COCKPIT_HEADING_BLEND_SEC, DEFAULT_FLIGHT_VIEW_CONTROLS } from './types';
import {
  applyFlightCameraPreset,
  type FlightCameraPresetId,
} from './flightViewer3dCameraPresets';
import { setChaseCameraFollowingTarget, setCockpitCameraView } from './flightViewer3dChaseCamera';
import {
  resampleCockpitGroundGraphics,
  updateCockpitAheadGroundRoute,
} from './flightViewerGroundRoute';
import { dedupeConsecutiveGroundPositions } from './flightViewerRouteGraphics';
import {
  addDefaultRouteAirPolyline,
  applyClearanceProfileToRoutePolylines,
  isRouteAirPolylineEntityId,
} from './routeClearanceRouteGraphics';
import type { RouteTerrainProfilePoint } from './routeTerrainProfile';
import { buildClearanceProfileRouteKey } from './clearanceProfileRouteKey';
import { clearanceProfileInputReady } from './planning3dClearanceEligibility';
import type { RouteClearanceTerrainStatus } from './routeClearanceProfileStatus';
import {
  summarizeRouteClearanceTerrain,
  type RouteClearanceTerrainSummary,
} from './routeClearanceSummary';
import type { FlightPlan } from '../../../../../types';
import { updateCockpitWaypointLabelVisibility } from './flightViewerCockpitLayers';
import {
  ensureFlightViewerAircraft,
  installChaseAircraftBillboardSceneRotation,
  removeFlightViewerAircraft,
  setFlightViewerAircraftVisible,
  uninstallChaseAircraftBillboardSceneRotation,
} from './flightViewerAircraft';
import {
  clearFlightViewer3dDebugFlags,
  setFlightViewer3dErrorFlag,
  setFlightViewer3dReadyFlag,
} from './flightViewer3dDebug';

/** Viewer 生成＋ルート構築のみ（地形タイルは ready 後に非同期） */
const VIEWER_BOOT_TIMEOUT_MS = 15_000;
const LABEL_DEPTH_TEST_DISTANCE = Number.POSITIVE_INFINITY;

const ROUTE_ENTITY_PREFIX = 'flight-viewer-route-';
const ROUTE_GROUND_POLYLINE_ID = 'flight-viewer-route-ground-line';

/** コックピット用地上ラベル・ルートの scaleByDistance（約 10 nm まで読める） */
const COCKPIT_GROUND_LABEL_SCALE = new NearFarScalar(500, 1.4, 185_200, 0.72);

export type { RouteClearanceTerrainStatus };

export type UseCesiumFlightOptions = {
  /** マウント済みコンテナ（callback ref で渡す） */
  mountEl: HTMLDivElement | null;
  waypoints: Waypoint3D[];
  imageryMode: FlightImageryMode;
  cameraMode: FlightCameraMode;
  isProUser: boolean;
  viewControls?: FlightViewControls;
  /** 1x = 計画速度に基づく再生時間（buildPlaybackPointsFromWaypoints の totalSec） */
  playbackSpeed?: FlightPlaybackSpeed;
  /** NavLog 整合の計画高度で余裕判定（未設定・区間なし時は赤判定しない） */
  flightPlan?: FlightPlan | null;
};

export type UseCesiumFlightResult = {
  ready: boolean;
  error: string | null;
  playing: boolean;
  progressPct: number;
  togglePlay: () => void;
  seekProgress: (pct: number) => void;
  totalDurationSec: number;
  retryInit: () => void;
  applyCameraPreset: (preset: FlightCameraPresetId) => void;
  clearanceTerrainStatus: RouteClearanceTerrainStatus;
  clearanceTerrainSummary: RouteClearanceTerrainSummary | null;
  /** 断面図用の点列（ready / partial のときだけ。地形未取得の点は terrainFt=null のまま） */
  clearanceProfile: RouteTerrainProfilePoint[] | null;
};

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timeoutId = window.setTimeout(() => {
      reject(new Error(message));
    }, ms);
    promise
      .then((value) => {
        window.clearTimeout(timeoutId);
        resolve(value);
      })
      .catch((err: unknown) => {
        window.clearTimeout(timeoutId);
        reject(err instanceof Error ? err : new Error(String(err)));
      });
  });
}

function saveCamera(viewer: Viewer) {
  const cam = viewer.camera;
  return {
    position: cam.position.clone(),
    direction: cam.direction.clone(),
    up: cam.up.clone(),
    right: cam.right.clone(),
  };
}

function restoreCamera(viewer: Viewer, snap: ReturnType<typeof saveCamera>) {
  viewer.camera.position = snap.position;
  viewer.camera.direction = snap.direction;
  viewer.camera.up = snap.up;
  viewer.camera.right = snap.right;
}

/** lookAt ロックを解除し、一時停止中の手動視点操作を許可する */
function unlockCamera(viewer: Viewer) {
  viewer.camera.lookAtTransform(Matrix4.IDENTITY);
}

function removeRouteEntities(viewer: Viewer) {
  removeFlightViewerAircraft(viewer);
  const toRemove = viewer.entities.values.filter((e) => {
    const id = e.id;
    return (
      typeof id === 'string' &&
      (isRouteAirPolylineEntityId(id) ||
        id === ROUTE_GROUND_POLYLINE_ID ||
        id.startsWith(ROUTE_ENTITY_PREFIX))
    );
  });
  for (const entity of toRemove) {
    viewer.entities.remove(entity);
  }
}

function terrainProviderSupportsGroundClamp(viewer: Viewer): boolean {
  return !(viewer.terrainProvider instanceof EllipsoidTerrainProvider);
}

function scheduleCockpitGroundResample(viewer: Viewer, waypoints: Waypoint3D[]): void {
  if (terrainProviderSupportsGroundClamp(viewer)) {
    void resampleCockpitGroundGraphics(viewer, waypoints).catch((e) => {
      console.error('cockpit ground resample failed', e);
    });
  }
}

function applyFlightRouteLayerVisibility(viewer: Viewer, mode: FlightCameraMode) {
  const cockpit = mode === 'cockpit';
  setDepthTestAgainstTerrain(viewer, !cockpit);
  for (const entity of viewer.entities.values) {
    const id = entity.id;
    if (typeof id === 'string' && isRouteAirPolylineEntityId(id)) {
      entity.show = !cockpit;
    }
  }
  const groundLine = viewer.entities.getById(ROUTE_GROUND_POLYLINE_ID);
  if (groundLine) groundLine.show = cockpit;

  for (const entity of viewer.entities.values) {
    const id = entity.id;
    if (typeof id !== 'string' || !id.startsWith(ROUTE_ENTITY_PREFIX)) continue;
    if (id.includes('wp-ground-')) {
      entity.show = cockpit;
      continue;
    }
    if (id.includes('-drop-')) {
      entity.show = cockpit;
      continue;
    }
    if (id.includes('-wp-')) {
      entity.show = !cockpit;
    }
  }
}

function addRouteGraphics(viewer: Viewer, waypoints: Waypoint3D[]) {
  if (waypoints.length < 1) return;
  const routePositions = waypoints.map((w) =>
    Cartesian3.fromDegrees(w.lon, w.lat, feetToMeters(w.altFt)),
  );
  const groundRoutePositions = dedupeConsecutiveGroundPositions(waypoints);
  const routeMagenta = new ColorMaterialProperty(Color.fromCssColorString('#FF00FF').withAlpha(0.92));

  if (routePositions.length >= 2) {
    addDefaultRouteAirPolyline(viewer, routePositions);
    if (groundRoutePositions.length >= 2) {
      const magentaSolid = Color.fromCssColorString('#FF00FF').withAlpha(0.95);
      viewer.entities.add({
        id: ROUTE_GROUND_POLYLINE_ID,
        show: false,
        polyline: {
          positions: groundRoutePositions,
          width: 8,
          material: routeMagenta,
          depthFailMaterial: new ColorMaterialProperty(magentaSolid),
        },
      });
    }
  }
  for (let i = 0; i < waypoints.length; i++) {
    const w = waypoints[i]!;
    const altM = feetToMeters(w.altFt);
    const atAlt = Cartesian3.fromDegrees(w.lon, w.lat, altM);
    const onGround = Cartesian3.fromDegrees(w.lon, w.lat, 0);
    viewer.entities.add({
      id: `${ROUTE_ENTITY_PREFIX}wp-${i}`,
      position: atAlt,
      label: {
        text: w.name,
        font: 'bold 14px sans-serif',
        fillColor: Color.WHITE,
        outlineColor: Color.BLACK,
        outlineWidth: 3,
        style: LabelStyle.FILL_AND_OUTLINE,
        verticalOrigin: 1,
        pixelOffset: new Cartesian2(0, -22),
        disableDepthTestDistance: LABEL_DEPTH_TEST_DISTANCE,
        scaleByDistance: new NearFarScalar(10, 1.25, 400_000, 0.9),
        showBackground: true,
        backgroundColor: Color.fromCssColorString('#0d1b2a').withAlpha(0.72),
        backgroundPadding: new Cartesian2(8, 5),
      },
      point: {
        pixelSize: 14,
        color: Color.fromCssColorString('#39FF14'),
        outlineColor: Color.BLACK,
        outlineWidth: 2,
        disableDepthTestDistance: LABEL_DEPTH_TEST_DISTANCE,
        scaleByDistance: new NearFarScalar(10, 1.1, 400_000, 0.85),
      },
    });
    viewer.entities.add({
      id: `${ROUTE_ENTITY_PREFIX}wp-ground-${i}`,
      show: false,
      position: onGround,
      label: {
        text: w.name,
        font: 'bold 15px sans-serif',
        fillColor: Color.WHITE,
        outlineColor: Color.BLACK,
        outlineWidth: 3,
        style: LabelStyle.FILL_AND_OUTLINE,
        verticalOrigin: 1,
        pixelOffset: new Cartesian2(0, -40),
        disableDepthTestDistance: LABEL_DEPTH_TEST_DISTANCE,
        scaleByDistance: COCKPIT_GROUND_LABEL_SCALE,
        showBackground: true,
        backgroundColor: Color.fromCssColorString('#0d1b2a').withAlpha(0.82),
        backgroundPadding: new Cartesian2(8, 5),
      },
      point: {
        pixelSize: 12,
        color: Color.fromCssColorString('#39FF14'),
        outlineColor: Color.BLACK,
        outlineWidth: 2,
        disableDepthTestDistance: LABEL_DEPTH_TEST_DISTANCE,
        scaleByDistance: COCKPIT_GROUND_LABEL_SCALE,
      },
    });
    if (altM > 2) {
      viewer.entities.add({
        id: `${ROUTE_ENTITY_PREFIX}drop-${i}`,
        show: false,
        polyline: {
          positions: [atAlt, onGround],
          width: 2,
          depthFailMaterial: new ColorMaterialProperty(
            Color.fromCssColorString('#7DAAF7').withAlpha(0.55),
          ),
          material: new PolylineDashMaterialProperty({
            color: Color.fromCssColorString('#7DAAF7').withAlpha(0.55),
            dashLength: 12,
          }),
        },
      });
    }
  }
}

function updateFollowCamera(
  viewer: Viewer,
  pose: ReturnType<typeof interpolatePlaybackAtTime>,
  tSec: number,
  playback: PlaybackPoint3D[],
  mode: FlightCameraMode,
  controls: FlightViewControls,
  routeWaypoints: Waypoint3D[],
) {
  const altFt = controls.previewAltitudeFt;
  if (mode === 'cockpit') {
    const headingDeg = smoothedPlaybackHeadingDeg(playback, tSec, COCKPIT_HEADING_BLEND_SEC);
    unlockCamera(viewer);
    setCockpitCameraView(viewer, pose.lon, pose.lat, feetToMeters(altFt), headingDeg);
    updateCockpitWaypointLabelVisibility(viewer, routeWaypoints, pose.lon, pose.lat);
    updateCockpitAheadGroundRoute(viewer, pose.lon, pose.lat, routeWaypoints, {
      forceTerrainSample: !viewer.clock.shouldAnimate,
    });
    return;
  }
  const pos = Cartesian3.fromDegrees(pose.lon, pose.lat, feetToMeters(altFt));
  unlockCamera(viewer);
  setChaseCameraFollowingTarget(
    viewer,
    pos,
    pose.headingDeg,
    controls.chaseDistanceM,
    controls.chasePitchDeg,
  );
}

function createGsiTerrainProvider(): TerrainProvider {
  return new GsiDemPngTerrainProvider() as unknown as TerrainProvider;
}

function setDepthTestAgainstTerrain(viewer: Viewer, enabled: boolean) {
  viewer.scene.globe.depthTestAgainstTerrain = enabled;
}

export function useCesiumFlight({
  mountEl,
  waypoints,
  imageryMode,
  cameraMode,
  isProUser,
  viewControls = DEFAULT_FLIGHT_VIEW_CONTROLS,
  playbackSpeed = 1,
  flightPlan = null,
}: UseCesiumFlightOptions): UseCesiumFlightResult {
  const viewerRef = useRef<Viewer | null>(null);
  const tilesetRef = useRef<Cesium3DTileset | null>(null);
  const playbackRef = useRef<PlaybackPoint3D[]>([]);
  const startJulianRef = useRef<JulianDate | null>(null);
  const totalSecRef = useRef(0);
  const cameraModeRef = useRef(cameraMode);
  const viewControlsRef = useRef(viewControls);
  const imageryApplyingRef = useRef(false);
  const wasAnimatingRef = useRef(false);
  /** boot 直後の初期 imagery 適用を effect で二重実行しない */
  const skipNextImageryEffectRef = useRef(false);

  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [totalDurationSec, setTotalDurationSec] = useState(0);
  const [initAttempt, setInitAttempt] = useState(0);
  const [clearanceTerrainStatus, setClearanceTerrainStatus] =
    useState<RouteClearanceTerrainStatus>('idle');

  const [clearanceTerrainSummary, setClearanceTerrainSummary] =
    useState<RouteClearanceTerrainSummary | null>(null);
  const [clearanceProfile, setClearanceProfile] = useState<RouteTerrainProfilePoint[] | null>(null);

  const clearanceProfileRef = useRef<RouteTerrainProfilePoint[] | null>(null);
  const flightPlanRef = useRef(flightPlan);
  flightPlanRef.current = flightPlan;

  cameraModeRef.current = cameraMode;
  viewControlsRef.current = viewControls;
  const playbackSpeedRef = useRef(playbackSpeed);
  playbackSpeedRef.current = playbackSpeed;
  const waypointsBootRef = useRef(waypoints);
  waypointsBootRef.current = waypoints;
  const routeWaypointsRef = useRef<Waypoint3D[]>(waypoints);
  routeWaypointsRef.current = waypoints;
  const imageryModeBootRef = useRef(imageryMode);
  imageryModeBootRef.current = imageryMode;

  const google3dAllowed = canUseGooglePhotorealistic3D(isProUser);

  const clearanceProfileRouteKey = useMemo(
    () => buildClearanceProfileRouteKey(flightPlan),
    [flightPlan],
  );

  const applyCachedClearancePolylines = useCallback((viewer: Viewer) => {
    const profile = clearanceProfileRef.current;
    if (!profile?.length) return;
    applyClearanceProfileToRoutePolylines(viewer, profile);
    applyFlightRouteLayerVisibility(viewer, cameraModeRef.current);
  }, []);

  const applyImagery = useCallback(
    async (viewer: Viewer, mode: FlightImageryMode) => {
      if (mode === 'google' && !google3dAllowed) return;
      const snap = saveCamera(viewer);
      imageryApplyingRef.current = true;
      try {
        viewer.imageryLayers.removeAll();
        if (tilesetRef.current) {
          viewer.scene.primitives.remove(tilesetRef.current);
          tilesetRef.current = null;
        }
        if (mode === 'gsi') {
          viewer.scene.globe.show = true;
          viewer.scene.globe.baseColor = Color.fromCssColorString('#1e3a5f');
          viewer.terrainProvider = createGsiTerrainProvider();
          setDepthTestAgainstTerrain(viewer, true);
          const imagery = new UrlTemplateImageryProvider(gsiSeamlessPhotoImageryOptions);
          viewer.imageryLayers.addImageryProvider(imagery);
          viewer.scene.globe.preloadAncestors = true;
          viewer.scene.globe.preloadSiblings = true;
          scheduleCockpitGroundResample(viewer, routeWaypointsRef.current);
        } else {
          const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim();
          if (!key) {
            throw new Error('VITE_GOOGLE_MAPS_API_KEY が未設定です（.env.local）');
          }
          GoogleMaps.defaultApiKey = key;
          const tileset = await createGooglePhotorealistic3DTileset({
            onlyUsingWithGoogleGeocoder: true,
          });
          viewer.scene.primitives.add(tileset);
          tilesetRef.current = tileset;
          viewer.scene.globe.show = true;
          setDepthTestAgainstTerrain(viewer, true);
        }
        restoreCamera(viewer, snap);
      } finally {
        imageryApplyingRef.current = false;
      }
    },
    [google3dAllowed],
  );

  const rebuildRoute = useCallback((viewer: Viewer, wps: Waypoint3D[]) => {
    routeWaypointsRef.current = wps;
    removeRouteEntities(viewer);
    addRouteGraphics(viewer, wps);
    const { points, totalSec } = buildPlaybackPointsFromWaypoints(wps);
    playbackRef.current = points;
    totalSecRef.current = totalSec;
    setTotalDurationSec(totalSec);

    const start = JulianDate.now();
    startJulianRef.current = start;
    const stop = JulianDate.addSeconds(start, Math.max(totalSec, 0.01), new JulianDate());
    viewer.clock.startTime = start.clone();
    viewer.clock.stopTime = stop.clone();
    viewer.clock.currentTime = start.clone();
    viewer.clock.clockRange = ClockRange.CLAMPED;
    viewer.clock.multiplier = playbackSpeedRef.current;
    viewer.clock.shouldAnimate = false;
    wasAnimatingRef.current = false;
    setProgressPct(0);
    setPlaying(false);
    ensureFlightViewerAircraft(
      viewer,
      points,
      start,
      viewControlsRef.current.previewAltitudeFt,
    );
    setFlightViewerAircraftVisible(viewer, cameraModeRef.current !== 'cockpit');
    applyFlightRouteLayerVisibility(viewer, cameraModeRef.current);
    if (wps.length >= 2) {
      applyFlightCameraPreset(viewer, 'route-overview', wps);
    }
    if (!(viewer.terrainProvider instanceof EllipsoidTerrainProvider)) {
      scheduleCockpitGroundResample(viewer, wps);
    }
  }, []);

  useEffect(() => {
    if (!mountEl) return;
    setError(null);
    setReady(false);
    clearFlightViewer3dDebugFlags();
    const el = mountEl;
    let cancelled = false;
    let resizeObserver: ResizeObserver | null = null;

    const runBootCore = (): Viewer => {
      const viewer = new Viewer(el, {
        animation: false,
        timeline: false,
        baseLayerPicker: false,
        geocoder: false,
        homeButton: false,
        sceneModePicker: false,
        navigationHelpButton: false,
        fullscreenButton: false,
        infoBox: false,
        selectionIndicator: false,
        baseLayer: false,
        terrainProvider: new EllipsoidTerrainProvider(),
        contextOptions: {
          webgl: {
            failIfMajorPerformanceCaveat: false,
            preserveDrawingBuffer: true,
          },
        },
      });
      setDepthTestAgainstTerrain(viewer, false);
      viewerRef.current = viewer;
      rebuildRoute(viewer, waypointsBootRef.current);

      const onTick = () => {
        const startJ = startJulianRef.current;
        if (!startJ || imageryApplyingRef.current) return;
        const tSec = JulianDate.secondsDifference(viewer.clock.currentTime, startJ);
        const total = totalSecRef.current || 1;
        const pose = interpolatePlaybackAtTime(playbackRef.current, Math.max(0, tSec));
        setProgressPct(Math.min(100, Math.max(0, (tSec / total) * 100)));

        const animating = viewer.clock.shouldAnimate;
        if (animating) {
          updateFollowCamera(
            viewer,
            pose,
            tSec,
            playbackRef.current,
            cameraModeRef.current,
            viewControlsRef.current,
            routeWaypointsRef.current,
          );
        } else if (wasAnimatingRef.current) {
          unlockCamera(viewer);
        }
        wasAnimatingRef.current = animating;
        setPlaying(animating);
      };
      viewer.clock.onTick.addEventListener(onTick);
      installChaseAircraftBillboardSceneRotation(viewer, () => cameraModeRef.current === 'chase');
      return viewer;
    };

    const runBoot = async (): Promise<void> => {
      const viewer = runBootCore();
      if (cancelled) {
        viewer.destroy();
        viewerRef.current = null;
        return;
      }

      skipNextImageryEffectRef.current = true;
      setReady(true);
      setFlightViewer3dReadyFlag(true);

      try {
        await applyImagery(viewer, imageryModeBootRef.current);
      } catch (e: unknown) {
        if (cancelled) return;
        console.error(e);
        const msg = e instanceof Error ? e.message : String(e);
        setError(msg);
        setFlightViewer3dErrorFlag(msg);
      }

      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => {
          if (viewer.isDestroyed()) return;
          viewer.resize();
        });
        resizeObserver.observe(el);
      }
    };

    void withTimeout(
      Promise.resolve().then(() => runBoot()),
      VIEWER_BOOT_TIMEOUT_MS,
      '3D ビューアの初期化がタイムアウトしました。再試行してください。',
    ).catch((e: unknown) => {
      if (cancelled) return;
      console.error(e);
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
      setFlightViewer3dErrorFlag(msg);
    });

    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      resizeObserver = null;
      clearFlightViewer3dDebugFlags();
      const v = viewerRef.current;
      if (v && !v.isDestroyed()) {
        uninstallChaseAircraftBillboardSceneRotation(v);
        v.destroy();
      }
      viewerRef.current = null;
      tilesetRef.current = null;
      setReady(false);
    };
  }, [mountEl, initAttempt, applyImagery, rebuildRoute]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed() || !ready) return;
    rebuildRoute(viewer, waypoints);
    if (clearanceProfileRef.current?.length) {
      applyCachedClearancePolylines(viewer);
    }
  }, [waypoints, ready, rebuildRoute, applyCachedClearancePolylines]);

  useEffect(() => {
    const plan = flightPlanRef.current;
    const canSample = clearanceProfileInputReady(plan);
    if (!ready || !canSample || !clearanceProfileRouteKey) {
      clearanceProfileRef.current = null;
      setClearanceTerrainStatus('idle');
      setClearanceTerrainSummary(null);
      setClearanceProfile(null);
      return undefined;
    }

    let cancelled = false;
    setClearanceTerrainStatus('loading');
    setClearanceTerrainSummary(null);
    setClearanceProfile(null);
    clearanceProfileRef.current = null;

    void import('./routeClearanceProfileLoad')
      .then(({ loadRouteClearanceProfileForViewer }) => loadRouteClearanceProfileForViewer(plan!))
      .then((result) => {
        if (cancelled) return;
        if (result.terrainStatus === 'unavailable') {
          clearanceProfileRef.current = null;
          setClearanceTerrainStatus('unavailable');
          setClearanceTerrainSummary(null);
          setClearanceProfile(null);
          if (result.reason === 'error') {
            console.error('route terrain profile load failed');
          }
          return;
        }
        clearanceProfileRef.current = result.profile;
        setClearanceTerrainStatus(result.terrainStatus);
        setClearanceTerrainSummary(summarizeRouteClearanceTerrain(result.profile));
        setClearanceProfile(result.profile);
        const viewer = viewerRef.current;
        if (viewer && !viewer.isDestroyed()) {
          applyCachedClearancePolylines(viewer);
        }
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        console.error('route terrain profile failed', e);
        clearanceProfileRef.current = null;
        setClearanceTerrainStatus('unavailable');
        setClearanceTerrainSummary(null);
        setClearanceProfile(null);
      });

    return () => {
      cancelled = true;
    };
  }, [clearanceProfileRouteKey, ready, applyCachedClearancePolylines]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed() || !ready) return;
    if (clearanceTerrainStatus !== 'ready' && clearanceTerrainStatus !== 'partial') {
      return;
    }
    if (!clearanceProfileRef.current?.length) return;
    applyCachedClearancePolylines(viewer);
  }, [ready, clearanceTerrainStatus, applyCachedClearancePolylines]);

  useEffect(() => {
    const viewer = viewerRef.current;
    const startJ = startJulianRef.current;
    if (!viewer || viewer.isDestroyed() || !ready || !startJ) return;
    // 再生中のみ chase 追従。停止中はモード切替時だけ姿勢を合わせる
    const tSec = JulianDate.secondsDifference(viewer.clock.currentTime, startJ);
    const pose = interpolatePlaybackAtTime(playbackRef.current, Math.max(0, tSec));
    setFlightViewerAircraftVisible(viewer, cameraMode !== 'cockpit');
    applyFlightRouteLayerVisibility(viewer, cameraMode);
    updateFollowCamera(
      viewer,
      pose,
      tSec,
      playbackRef.current,
      cameraMode,
      viewControlsRef.current,
      routeWaypointsRef.current,
    );
  }, [cameraMode, ready]);

  useEffect(() => {
    const viewer = viewerRef.current;
    const startJ = startJulianRef.current;
    if (!viewer || viewer.isDestroyed() || !ready || !startJ) return;
    if (!viewer.clock.shouldAnimate) {
      const tSec = JulianDate.secondsDifference(viewer.clock.currentTime, startJ);
      const pose = interpolatePlaybackAtTime(playbackRef.current, Math.max(0, tSec));
      updateFollowCamera(
        viewer,
        pose,
        tSec,
        playbackRef.current,
        cameraModeRef.current,
        viewControls,
        routeWaypointsRef.current,
      );
      return;
    }
    if (viewer.clock.shouldAnimate) {
      const tSec = JulianDate.secondsDifference(viewer.clock.currentTime, startJ);
      const pose = interpolatePlaybackAtTime(playbackRef.current, Math.max(0, tSec));
      updateFollowCamera(
        viewer,
        pose,
        tSec,
        playbackRef.current,
        cameraModeRef.current,
        viewControls,
        routeWaypointsRef.current,
      );
    }
  }, [viewControls, ready]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed() || !ready) return;
    if (imageryMode === 'google' && !google3dAllowed) return;
    if (skipNextImageryEffectRef.current) {
      skipNextImageryEffectRef.current = false;
      return;
    }
    void applyImagery(viewer, imageryMode).catch((e) => {
      console.error(e);
      setError(e instanceof Error ? e.message : String(e));
    });
  }, [imageryMode, google3dAllowed, ready, applyImagery]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed() || !ready) return;
    viewer.clock.multiplier = playbackSpeed;
  }, [playbackSpeed, ready]);

  useEffect(() => {
    const viewer = viewerRef.current;
    const startJ = startJulianRef.current;
    if (!viewer || viewer.isDestroyed() || !ready || !startJ) return;
    ensureFlightViewerAircraft(
      viewer,
      playbackRef.current,
      startJ,
      viewControls.previewAltitudeFt,
    );
  }, [viewControls.previewAltitudeFt, ready]);

  const retryInit = useCallback(() => {
    setInitAttempt((n) => n + 1);
  }, []);

  const togglePlay = useCallback(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    const next = !viewer.clock.shouldAnimate;
    viewer.clock.multiplier = playbackSpeedRef.current;
    viewer.clock.shouldAnimate = next;
    if (!next) {
      unlockCamera(viewer);
      wasAnimatingRef.current = false;
    }
    setPlaying(next);
  }, []);

  const applyCameraPreset = useCallback((preset: FlightCameraPresetId) => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    viewer.clock.shouldAnimate = false;
    wasAnimatingRef.current = false;
    setPlaying(false);
    applyFlightCameraPreset(viewer, preset, routeWaypointsRef.current);
  }, []);

  const seekProgress = useCallback((pct: number) => {
    const viewer = viewerRef.current;
    const startJ = startJulianRef.current;
    if (!viewer || viewer.isDestroyed() || !startJ) return;
    const total = totalSecRef.current;
    const tSec = (Math.min(100, Math.max(0, pct)) / 100) * total;
    viewer.clock.currentTime = JulianDate.addSeconds(startJ, tSec, new JulianDate());
    viewer.clock.shouldAnimate = false;
    wasAnimatingRef.current = false;
    setPlaying(false);
    const pose = interpolatePlaybackAtTime(playbackRef.current, tSec);
    setProgressPct((tSec / (total || 1)) * 100);
    updateFollowCamera(
      viewer,
      pose,
      tSec,
      playbackRef.current,
      cameraModeRef.current,
      viewControlsRef.current,
      routeWaypointsRef.current,
    );
  }, []);

  return {
    ready,
    error,
    playing,
    progressPct,
    togglePlay,
    seekProgress,
    totalDurationSec,
    retryInit,
    applyCameraPreset,
    clearanceTerrainStatus,
    clearanceTerrainSummary,
    clearanceProfile,
  };
}
