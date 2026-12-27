import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { UserMenu } from '@/components/marketing/UserMenu';
import { ProfileIdentityHeader } from '@/pages/profile/components/ProfileIdentityHeader';
import { CommentItem } from '@/pages/articles/components/CommentItem';
import type { ArticleComment } from '@/types/articles';
import * as authStore from '@/stores/authStore';

vi.mock('@/stores/authStore');

const BROKEN = 'https://example.com/broken-avatar.png';
const NEXT = 'https://example.com/next-avatar.png';

function mockAuth(avatarUrl: string | null) {
  const state = {
    user: { id: 'user-1', email: 'pilot@example.com' },
    profile: { id: 'user-1', username: 'pilot', avatar_url: avatarUrl, roll: 'Student' },
    signOut: vi.fn(),
  };
  vi.mocked(authStore.useAuthStore).mockImplementation(((selector?: (s: unknown) => unknown) =>
    selector ? selector(state) : state) as never);
}

describe('UserMenu avatar fallback', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('avatar_url があれば画像を表示する', () => {
    mockAuth(BROKEN);
    render(
      <MemoryRouter>
        <UserMenu />
      </MemoryRouter>,
    );
    expect(screen.getAllByRole('img').length).toBeGreaterThan(0);
  });

  it('画像の読み込みに失敗したらイニシャル表示へフォールバックする', () => {
    mockAuth(BROKEN);
    render(
      <MemoryRouter>
        <UserMenu />
      </MemoryRouter>,
    );
    for (const img of screen.getAllByRole('img')) {
      fireEvent.error(img);
    }
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getAllByText('P').length).toBeGreaterThan(0);
  });

  it('avatar_url が変わったらエラー状態をリセットする', () => {
    mockAuth(BROKEN);
    const { rerender } = render(
      <MemoryRouter>
        <UserMenu />
      </MemoryRouter>,
    );
    for (const img of screen.getAllByRole('img')) {
      fireEvent.error(img);
    }
    expect(screen.queryByRole('img')).toBeNull();

    mockAuth(NEXT);
    rerender(
      <MemoryRouter>
        <UserMenu />
      </MemoryRouter>,
    );
    const imgs = screen.getAllByRole('img');
    expect(imgs.length).toBeGreaterThan(0);
    expect(imgs[0]).toHaveAttribute('src', NEXT);
  });
});

describe('ProfileIdentityHeader avatar fallback', () => {
  const profile = (avatarUrl: string | null) =>
    ({ id: 'user-1', username: 'pilot', avatar_url: avatarUrl }) as never;

  it('画像の読み込みに失敗したらイニシャル表示へフォールバックする', () => {
    const { container } = render(
      <ProfileIdentityHeader profile={profile(BROKEN)} email="pilot@example.com" />,
    );
    const img = container.querySelector('img');
    expect(img).not.toBeNull();
    fireEvent.error(img as HTMLImageElement);
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('P')).toBeInTheDocument();
  });

  it('avatar_url が変わったらエラー状態をリセットする', () => {
    const { container, rerender } = render(
      <ProfileIdentityHeader profile={profile(BROKEN)} email="pilot@example.com" />,
    );
    fireEvent.error(container.querySelector('img') as HTMLImageElement);
    expect(container.querySelector('img')).toBeNull();

    rerender(<ProfileIdentityHeader profile={profile(NEXT)} email="pilot@example.com" />);
    expect(container.querySelector('img')).toHaveAttribute('src', NEXT);
  });
});

describe('CommentItem avatar fallback', () => {
  const comment = (avatarUrl: string | undefined): ArticleComment =>
    ({
      id: 'c1',
      content: 'コメント本文',
      created_at: '2026-12-21T00:00:00Z',
      user: { display_name: 'pilot', avatar_url: avatarUrl },
    }) as unknown as ArticleComment;

  const noop = vi.fn().mockResolvedValue(undefined);

  it('画像の読み込みに失敗したらイニシャル表示へフォールバックする', () => {
    const { container } = render(
      <MemoryRouter>
        <CommentItem comment={comment(BROKEN)} isOwner={false} onEdit={noop} onDelete={noop} />
      </MemoryRouter>,
    );
    const img = container.querySelector('img');
    expect(img).not.toBeNull();
    fireEvent.error(img as HTMLImageElement);
    // CommentItem は既存実装で画像を非表示にし、隣のイニシャル表示を出す
    expect((img as HTMLImageElement).style.display).toBe('none');
    const initial = screen.getByText('P');
    expect(initial).toBeInTheDocument();
    expect(initial.classList.contains('hidden')).toBe(false);
  });
});
