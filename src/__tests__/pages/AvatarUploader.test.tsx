import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { AvatarUploader } from '@/pages/profile/components/AvatarUploader';
import * as authStore from '@/stores/authStore';
import supabase from '@/utils/supabase';

vi.mock('@/stores/authStore');
vi.mock('@/utils/supabase', () => ({
  default: {
    from: vi.fn(),
    storage: {
      from: vi.fn(),
    },
  },
}));

const BROKEN = 'https://example.com/broken-avatar.png';
const NEXT = 'https://example.com/next-avatar.png';
const PUBLIC = 'https://example.com/storage/v1/object/public/avatars/avatar_user-1_1.png';

const uploadMock = vi.fn();
const getPublicUrlMock = vi.fn();
const createSignedUrlMock = vi.fn();
const removeMock = vi.fn();
const updateProfileMock = vi.fn();
const updateEqMock = vi.fn();

function mockAuth() {
  const state = {
    user: { id: 'user-1', email: 'pilot@example.com' },
    updateProfile: updateProfileMock,
  };
  vi.mocked(authStore.useAuthStore).mockImplementation(((selector?: (s: unknown) => unknown) =>
    selector ? selector(state) : state) as never);
}

describe('AvatarUploader', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth();
    updateProfileMock.mockResolvedValue({ error: null });
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(() => 'blob:preview'),
    });

    uploadMock.mockResolvedValue({ data: { path: 'avatar_user-1_1.png' }, error: null });
    getPublicUrlMock.mockReturnValue({ data: { publicUrl: PUBLIC } });
    createSignedUrlMock.mockResolvedValue({
      data: { signedUrl: 'https://example.com/signed' },
      error: null,
    });
    removeMock.mockResolvedValue({ data: null, error: null });
    vi.mocked(supabase.storage.from).mockReturnValue({
      upload: uploadMock,
      getPublicUrl: getPublicUrlMock,
      createSignedUrl: createSignedUrlMock,
      remove: removeMock,
    } as never);

    updateEqMock.mockResolvedValue({ error: null });
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn().mockResolvedValue({ data: { id: 'user-1' }, error: null }),
        })),
      })),
      update: vi.fn(() => ({ eq: updateEqMock })),
      insert: vi.fn().mockResolvedValue({ error: null }),
    } as never);
  });

  it('保存済み画像の読み込みに失敗したらイニシャルへフォールバックし、削除ボタンは残す', () => {
    const { container } = render(<AvatarUploader currentAvatarUrl={BROKEN} />);
    const img = screen.getByAltText('プロフィール画像');
    fireEvent.error(img);
    expect(screen.queryByAltText('プロフィール画像')).toBeNull();
    expect(screen.getByText('P')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '削除' })).toBeInTheDocument();
    expect(container).toBeTruthy();
  });

  it('currentAvatarUrl が変わったらエラー状態をリセットして新しい画像を表示する', () => {
    const { rerender } = render(<AvatarUploader currentAvatarUrl={BROKEN} />);
    fireEvent.error(screen.getByAltText('プロフィール画像'));
    expect(screen.queryByAltText('プロフィール画像')).toBeNull();

    rerender(<AvatarUploader currentAvatarUrl={NEXT} />);
    expect(screen.getByAltText('プロフィール画像')).toHaveAttribute('src', NEXT);
  });

  it('アップロード後は public URL だけを保存し、署名付き URL は作らない', async () => {
    const onUploadComplete = vi.fn();
    const { container } = render(
      <AvatarUploader currentAvatarUrl={null} onUploadComplete={onUploadComplete} />,
    );
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['img'], 'avatar.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => expect(onUploadComplete).toHaveBeenCalledWith(PUBLIC));

    const updateMock = vi.mocked(supabase.from).mock.results[0]?.value as {
      update?: ReturnType<typeof vi.fn>;
    };
    expect(updateMock.update).toHaveBeenCalledWith({ avatar_url: PUBLIC });
    expect(updateProfileMock).toHaveBeenCalledWith({ avatar_url: PUBLIC });

    // バックグラウンド処理が走る余地を与えても署名付き URL は生成されない
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(createSignedUrlMock).not.toHaveBeenCalled();
    for (const call of updateProfileMock.mock.calls) {
      expect(JSON.stringify(call[0])).not.toContain('/object/sign/');
    }
  });
});
