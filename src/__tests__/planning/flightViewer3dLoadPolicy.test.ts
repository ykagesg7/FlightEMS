import { describe, expect, it } from 'vitest';
import {
  FLIGHT_VIEWER_3D_MOUNT_TIMEOUT_MS,
  FLIGHT_VIEWER_3D_MOUNT_STALL_MESSAGE,
} from '../../pages/planning/components/flight/flightViewer3d/flightViewer3dLazy';

describe('flight viewer 3d load policy', () => {
  it('uses a 30 second post-chunk mount stall limit', () => {
    expect(FLIGHT_VIEWER_3D_MOUNT_TIMEOUT_MS).toBe(30_000);
  });

  it('exposes a user-facing mount stall message', () => {
    expect(FLIGHT_VIEWER_3D_MOUNT_STALL_MESSAGE.length).toBeGreaterThan(10);
  });
});