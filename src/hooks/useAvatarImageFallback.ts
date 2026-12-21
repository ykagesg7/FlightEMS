import { useCallback, useState } from 'react';

export interface AvatarImageFallback {
  /** 画像を表示してよいか（URL があり、その URL の読み込みに失敗していない） */
  showImage: boolean;
  /** <img> の onError に渡す。失敗した URL を記録し、イニシャル等のフォールバック表示へ切り替える */
  onError: () => void;
}

/**
 * アバター画像の読み込み失敗時に、壊れた画像アイコンではなく
 * 既存のイニシャル／デフォルト表示へ確実にフォールバックするためのフック。
 * 失敗した URL 自体を記録するため、avatarUrl が別の URL に変われば自動的に再表示を試みる。
 */
export function useAvatarImageFallback(
  avatarUrl: string | null | undefined,
): AvatarImageFallback {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const onError = useCallback(() => {
    setFailedUrl(avatarUrl ?? null);
  }, [avatarUrl]);

  const showImage = Boolean(avatarUrl) && failedUrl !== avatarUrl;

  return { showImage, onError };
}
