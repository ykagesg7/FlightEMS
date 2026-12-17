import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Profile } from '../../stores/authStore';
import { useFlightViewer3dProUser } from '../../pages/planning/hooks/useFlightViewer3dProUser';

const useAuthMock = vi.fn();

vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => useAuthMock(),
}));

function profileWithRoll(roll: string): Profile {
  return {
    roll,
  } as Profile;
}

describe('useFlightViewer3dProUser', () => {
  beforeEach(() => {
    useAuthMock.mockReset();
  });

  it.each([
    ['admin', true],
    ['Admin', true],
    ['ADMIN', true],
  ])('returns true when roll is %s', (roll, expected) => {
    useAuthMock.mockReturnValue({ profile: profileWithRoll(roll) });
    const { result } = renderHook(() => useFlightViewer3dProUser());
    expect(result.current).toBe(expected);
  });

  it.each([
    ['Student', false],
    ['fan', false],
    ['ppl', false],
    ['other', false],
  ])('returns false when roll is %s (not admin)', (roll, expected) => {
    useAuthMock.mockReturnValue({ profile: profileWithRoll(roll) });
    const { result } = renderHook(() => useFlightViewer3dProUser());
    expect(result.current).toBe(expected);
  });

  it('returns false when profile is null', () => {
    useAuthMock.mockReturnValue({ profile: null });
    const { result } = renderHook(() => useFlightViewer3dProUser());
    expect(result.current).toBe(false);
  });
});