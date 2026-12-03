import { Suspense, useEffect, useRef, useState } from 'react';
import type { FlightViewer3DProps } from './types';
import {
  FLIGHT_VIEWER_3D_CHUNK_TIMEOUT_MS,
  FLIGHT_VIEWER_3D_MOUNT_STALL_MESSAGE,
  FLIGHT_VIEWER_3D_MOUNT_TIMEOUT_MS,
  LazyFlightViewer3D,
  flightViewer3DModulePromise,
  preloadFlightViewer3DModule,
} from './flightViewer3dLazy';
import { FlightViewer3DErrorBoundary } from './FlightViewer3DErrorBoundary';

type ChunkPhase = 'loading' | 'error';

function isFlightViewerShellMounted(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.__flightViewer3dShellMounted) return true;
  if (window.__flightViewer3dReady) return true;
  if (document.querySelector('[data-testid="flight-viewer-3d"]')) return true;
  return false;
}

/**
 * チャンク待ちと Suspense を二重にしない: すぐ Lazy をマウントし Suspense fallback のみ表示。
 * タイムアウト / import 失敗 / マウント停滞はパネル内エラー（無限スピナー回避）。
 */
export function FlightViewer3DSuspense(props: FlightViewer3DProps) {
  const { fillAvailableHeight = false } = props;
  const [attempt, setAttempt] = useState(0);
  const fillShellClass = fillAvailableHeight
    ? 'flex h-full min-h-0 flex-1 flex-col'
    : undefined;
  const [chunkPhase, setChunkPhase] = useState<ChunkPhase>('loading');
  const [chunkError, setChunkError] = useState<string | null>(null);
  const [chunkReady, setChunkReady] = useState(false);
  const [mountStallError, setMountStallError] = useState<string | null>(null);
  const shellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setChunkPhase('loading');
    setChunkError(null);
    setChunkReady(false);
    setMountStallError(null);
    let settled = false;

    const timeoutId = window.setTimeout(() => {
      if (!settled) {
        setChunkPhase('error');
        setChunkError(
          '3D プレビューの読み込みがタイムアウトしました。回線が遅い場合は再試行してください。',
        );
      }
    }, FLIGHT_VIEWER_3D_CHUNK_TIMEOUT_MS);

    flightViewer3DModulePromise
      .then(() => {
        settled = true;
        window.clearTimeout(timeoutId);
        setChunkError(null);
        setChunkPhase('loading');
        setChunkReady(true);
      })
      .catch((e: unknown) => {
        settled = true;
        window.clearTimeout(timeoutId);
        setChunkPhase('error');
        setChunkError(
          e instanceof Error ? e.message : '3D プレビューの読み込みに失敗しました。',
        );
      });

    return () => {
      settled = true;
      window.clearTimeout(timeoutId);
    };
  }, [attempt]);

  useEffect(() => {
    if (!chunkReady || mountStallError || chunkPhase === 'error') return undefined;

    let cancelled = false;
    const started = performance.now();

  const pollId = window.setInterval(() => {
      if (cancelled) return;
      if (isFlightViewerShellMounted()) {
        cancelled = true;
        window.clearInterval(pollId);
        setMountStallError(null);
        return;
      }
      if (window.__flightViewer3dError) {
        cancelled = true;
        window.clearInterval(pollId);
        setMountStallError(window.__flightViewer3dError);
        return;
      }
      if (performance.now() - started >= FLIGHT_VIEWER_3D_MOUNT_TIMEOUT_MS) {
        cancelled = true;
        window.clearInterval(pollId);
        setMountStallError(FLIGHT_VIEWER_3D_MOUNT_STALL_MESSAGE);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearInterval(pollId);
    };
  }, [chunkReady, attempt, mountStallError, chunkPhase]);

  const retry = () => {
    preloadFlightViewer3DModule();
    setAttempt((n) => n + 1);
  };

  if ((chunkPhase === 'error' && chunkError) || mountStallError) {
    const message = mountStallError ?? chunkError;
    return (
      <div
        className="flex min-h-[12rem] flex-col items-center justify-center gap-3 px-4 text-center"
        role="alert"
        data-testid="flight-viewer-3d-load-error"
      >
        <p className="text-sm text-red-200">{message}</p>
        <button
          type="button"
          onClick={retry}
          className="min-h-[44px] rounded border border-brand-primary/50 px-4 py-2 text-sm text-brand-primary hover:bg-brand-primary/10"
        >
          再試行
        </button>
      </div>
    );
  }

  const suspenseFallback = fillAvailableHeight
    ? 'flex min-h-0 flex-1 items-center justify-center text-sm text-gray-400'
    : 'flex h-48 items-center justify-center text-sm text-gray-400';

  const content = (
    <FlightViewer3DErrorBoundary onReset={() => setAttempt((n) => n + 1)}>
      <Suspense
        fallback={
          <div className={suspenseFallback} role="status">
            3D プレビューを読み込み中…
          </div>
        }
      >
        <LazyFlightViewer3D key={attempt} {...props} />
      </Suspense>
    </FlightViewer3DErrorBoundary>
  );

  const shell = fillShellClass ? (
    <div ref={shellRef} className={fillShellClass}>
      {content}
    </div>
  ) : (
    <div ref={shellRef}>{content}</div>
  );

  return shell;
}