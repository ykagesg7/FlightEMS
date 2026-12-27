import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { useAvatarImageFallback } from '@/hooks/useAvatarImageFallback';

const Probe: React.FC<{ url: string | null | undefined; fallbackText?: string }> = ({
  url,
  fallbackText = 'FB',
}) => {
  const { showImage, onError } = useAvatarImageFallback(url);
  return url && showImage ? (
    <img src={url} alt="avatar" onError={onError} />
  ) : (
    <span>{fallbackText}</span>
  );
};

describe('useAvatarImageFallback', () => {
  it('URL があれば画像を表示する', () => {
    render(<Probe url="https://example.com/a.png" />);
    expect(screen.getByRole('img', { name: 'avatar' })).toHaveAttribute(
      'src',
      'https://example.com/a.png',
    );
  });

  it('URL がなければフォールバックを表示する', () => {
    render(<Probe url={null} />);
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('FB')).toBeInTheDocument();
  });

  it('読み込みに失敗したらフォールバックへ切り替え、同じ URL では画像へ戻らない', () => {
    const { rerender } = render(<Probe url="https://example.com/broken.png" />);
    fireEvent.error(screen.getByRole('img', { name: 'avatar' }));
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('FB')).toBeInTheDocument();

    rerender(<Probe url="https://example.com/broken.png" fallbackText="FB2" />);
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('FB2')).toBeInTheDocument();
  });

  it('URL が別の値に変わったらエラー状態をリセットして画像を再表示する', () => {
    const { rerender } = render(<Probe url="https://example.com/broken.png" />);
    fireEvent.error(screen.getByRole('img', { name: 'avatar' }));
    expect(screen.queryByRole('img')).toBeNull();

    rerender(<Probe url="https://example.com/new.png" />);
    expect(screen.getByRole('img', { name: 'avatar' })).toHaveAttribute(
      'src',
      'https://example.com/new.png',
    );
  });
});
