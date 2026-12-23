import { fireEvent, render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import WelcomeSetupPage from '@/pages/welcome/WelcomeSetupPage';
import type { AuthState } from '@/stores/authStore';
import * as authStore from '@/stores/authStore';

vi.mock('@/stores/authStore');
vi.mock('@/auth/profileSetup', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/auth/profileSetup')>();
  return {
    ...actual,
    completeWelcomeSetup: vi.fn().mockResolvedValue({ error: null }),
    syncLearnerProfileAfterSignIn: vi.fn().mockResolvedValue(null),
  };
});
vi.mock('@/utils/cohortApi', () => ({
  upsertUserCohort: vi.fn().mockResolvedValue({ data: { cohort_key: 'CPL-UNDECIDED' }, error: null }),
}));
vi.mock('@/utils/pushNotifications', () => ({
  registerPushSubscriptionIfAllowed: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/pages/profile/hooks/useNotificationSettings', () => ({
  useNotificationSettings: () => ({
    settings: {
      learning_reminder_enabled: true,
      new_content_enabled: true,
      mission_update_enabled: true,
      email_notifications_enabled: false,
      notification_time: '09:00:00',
    },
    isLoading: false,
    saveSettings: vi.fn().mockResolvedValue({ error: null }),
    toggleSetting: vi.fn(),
    updateSetting: vi.fn(),
  }),
}));
vi.mock('@/utils/importOAuthAvatar', () => ({
  importOAuthAvatarIfAvailable: vi.fn().mockResolvedValue({ avatarUrl: null, error: null }),
}));
vi.mock('@/utils/awardQuizSessionXp', () => ({
  awardRegistrationXp: vi.fn().mockResolvedValue(undefined),
}));

const BROKEN = 'https://example.com/broken-avatar.png';
const NEXT = 'https://example.com/next-avatar.png';

function createAuthState(avatarUrl: string | null): AuthState {
  return {
    user: { id: 'user-1' } as AuthState['user'],
    profile: {
      id: 'user-1',
      username: 'pilot',
      email: 'pilot@example.com',
      roll: 'Student',
      onboarding_completed_at: null,
      leaderboard_opt_in: false,
      leaderboard_display_name: null,
      created_at: null,
      updated_at: null,
      full_name: null,
      avatar_url: avatarUrl,
      website: null,
      rank: null,
      xp_points: null,
      social_links: null,
      bio: null,
      password_updated_at: null,
      mfa_required_at_login: false,
    },
    session: null,
    loading: false,
    initialized: true,
    passwordRecoveryPending: false,
    setUser: vi.fn(),
    setProfile: vi.fn(),
    setSession: vi.fn(),
    setLoading: vi.fn(),
    setInitialized: vi.fn(),
    setPasswordRecoveryPending: vi.fn(),
    signIn: vi.fn(),
    signUp: vi.fn(),
    signInWithGoogle: vi.fn(),
    signInWithOtp: vi.fn(),
    signOut: vi.fn(),
    resetPassword: vi.fn(),
    updatePasswordFromRecovery: vi.fn(),
    refreshSession: vi.fn(),
    ensureProfileAfterOAuth: vi.fn(),
    updateProfile: vi.fn().mockResolvedValue({ error: null }),
    fetchProfile: vi.fn(),
    createProfile: vi.fn(),
  } as unknown as AuthState;
}

function mockAuth(avatarUrl: string | null) {
  vi.mocked(authStore.useAuthStore).mockImplementation(((selector?: (s: AuthState) => unknown) => {
    const state = createAuthState(avatarUrl);
    return selector ? selector(state) : state;
  }) as never);
}

function ui() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/welcome?next=/']}>
        <WelcomeSetupPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const findImg = (container: HTMLElement, src: string) =>
  Array.from(container.querySelectorAll('img')).find((img) => img.getAttribute('src') === src) ??
  null;

describe('WelcomeSetupPage avatar fallback', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('画像の読み込みに失敗したらイニシャル表示へフォールバックする', () => {
    mockAuth(BROKEN);
    const { container } = render(ui());
    const img = findImg(container, BROKEN);
    expect(img).not.toBeNull();
    fireEvent.error(img as HTMLImageElement);
    expect(findImg(container, BROKEN)).toBeNull();
  });

  it('avatar_url が変わったらエラー状態をリセットする', () => {
    mockAuth(BROKEN);
    const { container, rerender } = render(ui());
    fireEvent.error(findImg(container, BROKEN) as HTMLImageElement);
    expect(findImg(container, BROKEN)).toBeNull();

    mockAuth(NEXT);
    rerender(ui());
    expect(findImg(container, NEXT)).not.toBeNull();
  });
});
