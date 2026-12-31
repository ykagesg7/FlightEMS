import { MDXProvider } from '@mdx-js/react';
import React, { useEffect, useState } from 'react';
import { isChunkLoadFailure, reloadOnceForStaleChunk } from '../../utils/chunkLoadRecovery';
import { WITHDRAWN_ARTICLE_MESSAGE } from '../../constants/withdrawnArticleIds';
import { resolveWithdrawnArticleBasename } from '../../utils/withdrawnArticleRoute';
import type { ArticleMeta, MDXModule, MdxHeroDisplayFlags } from '../../types/articles';
import { getArticleBySlug } from '../../utils/articlesIndex';
import { loadDevMdxModule } from '../../utils/spiralDevMdx';
import MDXContent from './MDXContent';

interface MDXLoaderProps {
  contentId: string; // コンテンツID（後方互換性のため）
  slug?: string; // 新しいslugベースのローディング
  showPath?: boolean; // ファイルパスを表示するかどうか
}

// コンテンツ読み込みが完了したときに発火するカスタムイベント
export const MDX_CONTENT_LOADED_EVENT = 'mdx-content-loaded';

// UUIDの形式かどうかをチェック
const isUUID = (str: string): boolean => {
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidPattern.test(str);
};

const MDXLoader: React.FC<MDXLoaderProps> = ({ contentId, slug, showPath }) => {
  const [Content, setContent] = useState<React.ComponentType | null>(null);
  const [meta, setMeta] = useState<ArticleMeta | null>(null);
  const [mdxHeroFlags, setMdxHeroFlags] = useState<MdxHeroDisplayFlags | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadMDX = async () => {
      try {
        setLoading(true);
        setError(null);
        setLoadError(null);

        let module: MDXModule;
        let articleMeta: ArticleMeta | null = null;

        if (!slug && resolveWithdrawnArticleBasename(contentId)) {
          setError(WITHDRAWN_ARTICLE_MESSAGE);
          setContent(null);
          setMeta(null);
          setMdxHeroFlags(null);
          setLoading(false);
          return;
        }

        // slugが指定されている場合は新しいインデックスベースのローディング
        if (slug) {
          const articleEntry = await getArticleBySlug(slug);
          if (!articleEntry) {
            throw new Error(`記事が見つかりません: ${slug}`);
          }
          module = await articleEntry.loader();
          articleMeta = articleEntry.meta;
        } else {
          // 後方互換性のため、contentIdベースのローディングも保持
          // UUIDの場合は特別なエラーメッセージを表示
          if (isUUID(contentId)) {
            console.error('UUIDフォーマットのコンテンツIDは現在サポートされていません:', contentId);
            setError(`コンテンツID "${contentId}" はUUIDフォーマットのため読み込めません。代わりに管理者ページから新しいコンテンツを追加してください。`);
            setContent(null);
            setLoading(false);
            return;
          }

          const devLoader = loadDevMdxModule(contentId);
          if (devLoader) {
            module = await devLoader();
          } else {
            // 従来の動的インポート方式
            try {
              // Try articles directory first
              module = await import(`../../content/articles/${contentId}.mdx`);
            } catch (_err) {
              // If articles fails, try lessons directory
              try {
                module = await import(`../../content/lessons/${contentId}.mdx`);
              } catch (_err2) {
                module = await import(`../../content/${contentId}.mdx`);
              }
            }
          }
          articleMeta = module.meta || null;
        }

        setContent(() => module.default);
        setMeta(articleMeta);
        setMdxHeroFlags(module.mdxHeroDisplayFlags ?? null);
        setError(null);
      } catch (err) {
        console.error('MDXの読み込みに失敗しました:', err);
        const identifier = slug || contentId;
        setLoadError(err);
        if (isChunkLoadFailure(err)) {
          setError(
            `コンテンツ "${identifier}" の読み込みに失敗しました。アプリが更新された可能性があります。再読み込みしてください。`,
          );
        } else {
          setError(`コンテンツ "${identifier}" の読み込みに失敗しました。ファイルが存在するか確認してください。`);
        }
        setContent(null);
        setMeta(null);
        setMdxHeroFlags(null);
      } finally {
        setLoading(false);
      }
    };

    loadMDX();
  }, [contentId, slug]);

  // コンテンツの読み込みが完了したときにイベントを発火
  useEffect(() => {
    if (!loading && Content) {
      // 少し遅延させてコンテンツがDOMに反映された後にイベントを発火
      const timer = setTimeout(() => {
        window.dispatchEvent(new CustomEvent(MDX_CONTENT_LOADED_EVENT, {
          detail: {
            contentId: contentId,
            slug: slug || meta?.slug,
            meta: meta
          }
        }));
        // コンテンツ読み込み完了
      }, 200);

      return () => clearTimeout(timer);
    }
  }, [loading, Content, contentId, slug, meta]);

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="本文を読み込み中">
        <div className="h-8 w-1/2 animate-pulse rounded bg-brand-surface" />
        <div className="h-64 animate-pulse rounded-lg bg-brand-secondary-dark" />
      </div>
    );
  }

  if (error) {
    const chunkError = loadError ? isChunkLoadFailure(loadError) : false;
    return (
      <div className="bg-red-100 border-l-4 border-red-500 p-4 my-4 rounded-lg shadow-sm">
        <p className="text-red-700">{error}</p>
        <p className="text-sm text-red-600 mt-2">
          以下のコンテンツIDが使用されました: {contentId}
        </p>
        {chunkError ? (
          <button
            type="button"
            onClick={() => reloadOnceForStaleChunk()}
            className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
          >
            ページを再読み込み
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="mdx-container">
      {showPath && (
        <div className="bg-gray-100 text-gray-600 text-sm p-2 mb-4 rounded-lg shadow-sm">
          {slug ? `Slug: ${slug}` : `コンテンツID: ${contentId}`}
          {meta && <span className="ml-2">({meta.title})</span>}
        </div>
      )}
      {Content ? (
        <MDXProvider>
          <MDXContent meta={meta} contentId={contentId} mdxHeroFlags={mdxHeroFlags}>
            <Content />
          </MDXContent>
        </MDXProvider>
      ) : null}
    </div>
  );
};

export default MDXLoader;
