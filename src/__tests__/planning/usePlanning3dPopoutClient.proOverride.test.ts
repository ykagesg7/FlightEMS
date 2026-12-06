import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createPlanning3dPopoutState,
  parsePlanning3dPopoutMessage,
} from '../../pages/planning/components/flight/flightViewer3d/planning3dPopoutSync';
import { createDefaultPlanning3dViewerUi } from '../../pages/planning/components/flight/flightViewer3d/planning3dViewerUi';

const proFromAuthMock = vi.hoisted(() => vi.fn(() => false));

vi.mock('../../pages/planning/hooks/useFlightViewer3dProUser', () => ({
  useFlightViewer3dProUser: () => proFromAuthMock(),
}));

import { usePlanning3dPopoutClient } from '../../pages/planning/components/flight/flightViewer3d/usePlanning3dPopoutClient';

describe('usePlanning3dPopoutClient isProUser override', () => {
  const sampleWaypoints = [
    { name: 'A', lat: 33.1, lon: 130.2, altFt: 1000, speedKts: 120 },
  ];

  const channels: { onmessage: ((ev: MessageEvent) => void) | null }[] = [];

  beforeEach(() => {
    proFromAuthMock.mockReset();
    proFromAuthMock.mockReturnValue(false);
    channels.length = 0;
    vi.stubGlobal(
      'BroadcastChannel',
      class {
        onmessage: ((ev: MessageEvent) => void) | null = null;
        constructor() {
          channels.push(this);
        }
        postMessage() {}
        close() {}
      },
    );
  });

  it('does not set isProUser true from channel when auth hook is false', () => {
    const { result } = renderHook(() => usePlanning3dPopoutClient());
    expect(result.current.isProUser).toBe(false);

    const viewerUi = createDefaultPlanning3dViewerUi(sampleWaypoints);
    const payload = createPlanning3dPopoutState(sampleWaypoints, true, 5, viewerUi);
    const wire = parsePlanning3dPopoutMessage({ type: 'state', payload });
    expect(wire?.type).toBe('state');

    const channel = channels[channels.length - 1]!;
    act(() => {
      channel.onmessage?.({ data: { type: 'state', payload } } as MessageEvent);
    });

    expect(result.current.isProUser).toBe(false);
    expect(result.current.revision).toBe(5);
    expect(result.current.waypoints).toHaveLength(1);
  });

  it('sets isProUser true from auth hook even when channel says false', () => {
    proFromAuthMock.mockReturnValue(true);
    const { result, rerender } = renderHook(() => usePlanning3dPopoutClient());
    rerender();
    expect(result.current.isProUser).toBe(true);

    const viewerUi = createDefaultPlanning3dViewerUi(sampleWaypoints);
    const payload = createPlanning3dPopoutState(sampleWaypoints, false, 6, viewerUi);

    const channel = channels[channels.length - 1]!;
    act(() => {
      channel.onmessage?.({ data: { type: 'state', payload } } as MessageEvent);
    });

    expect(result.current.isProUser).toBe(true);
  });
});