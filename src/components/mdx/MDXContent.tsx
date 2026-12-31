import 'katex/dist/katex.min.css';
import { MDXProvider } from '@mdx-js/react';
import React, { Suspense } from 'react';
import ArticleHeader from '../../pages/articles/components/ArticleHeader';
import RelatedArticles from '../../pages/articles/components/RelatedArticles';
import TableOfContents from '../../pages/articles/components/TableOfContents';
import ArticleJsonLd from '../../pages/articles/components/seo/ArticleJsonLd';
import ArticleMetaTags from '../../pages/articles/components/seo/ArticleMetaTags';
import { buildAbsoluteUrl, getSiteOrigin } from '../../config/siteOrigin';
import { buildArticleCanonicalPath } from '../../utils/articleCanonicalPath';
import type { ArticleMeta, MdxHeroDisplayFlags } from '../../types/articles';
import { shouldShowAutoArticleHero } from '../../utils/articleHeroDisplay';
import ArticleHero from './ArticleHero';
import { Callout, Footnote, FootnoteRef } from './CalloutComponents';
import CalloutBox from './CalloutBox';
import CodeBlock from './CodeBlock';
import Highlight from './Highlight';
import ImageWithOptimization from './ImageWithOptimization';
import {
  blockquoteClassName,
  classifyBlockquote,
  getBlockquoteLeadingText,
} from './blockquoteVariant';
import { countMdxTableColumns } from './mdxTableUtils';
import { MdxHeadingIdProvider, useMdxHeadingId } from './MdxHeadingIdContext';

const DiagramComponent = React.lazy(() => import('./DiagramComponent'));
const QuizComponent = React.lazy(() => import('./QuizComponent'));
const SpiralNodeMiniQuiz = React.lazy(() => import('./SpiralNodeMiniQuiz'));

type HeadingProps = React.HTMLAttributes<HTMLHeadingElement>;
type ParagraphProps = React.HTMLAttributes<HTMLParagraphElement>;
type ListProps = React.HTMLAttributes<HTMLUListElement | HTMLOListElement>;
type ListItemProps = React.HTMLAttributes<HTMLLIElement>;
type TableProps = React.HTMLAttributes<HTMLTableElement>;
type TableCellProps = React.HTMLAttributes<HTMLTableCellElement>;
type TableRowProps = React.HTMLAttributes<HTMLTableRowElement>;
type AnchorProps = React.HTMLAttributes<HTMLAnchorElement>;
type BlockquoteProps = React.HTMLAttributes<HTMLElement>;

const BLOCK_TAGS = new Set([
  'div',
  'p',
  'ul',
  'ol',
  'table',
  'blockquote',
  'pre',
  'h1',
  'h2',
  'h3',
  'h4',
  'section',
  'figure',
]);

function hasBlockChild(children: React.ReactNode): boolean {
  return React.Children.toArray(children).some((child) => {
    if (!React.isValidElement(child)) return false;
    const type = child.type;
    if (typeof type === 'string') {
      return BLOCK_TAGS.has(type);
    }
    return true;
  });
}

const diagramFallback = (
  <div className="my-6 h-32 animate-pulse rounded-lg bg-brand-surface" aria-hidden />
);

function MdxThemeHeading({
  tag: Tag,
  className,
  ...props
}: HeadingProps & { tag: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'; className: string }) {
  const id = useMdxHeadingId(props);
  return <Tag className={className} {...props} id={id} />;
}

const MdxWideTableContext = React.createContext(false);

function MdxTableTh({
  borderColor,
  ...props
}: TableCellProps & { borderColor: string }) {
  const wide = React.useContext(MdxWideTableContext);
  return (
    <th
      className={`border ${borderColor} bg-brand-surface p-3 text-left text-[var(--text-primary)] ${wide ? 'whitespace-nowrap' : 'break-words'}`}
      {...props}
    />
  );
}

function MdxTableTd({ borderColor, textColor, ...props }: TableCellProps & { borderColor: string; textColor: string }) {
  const wide = React.useContext(MdxWideTableContext);
  return (
    <td
      className={`border ${borderColor} p-3 ${wide ? 'whitespace-nowrap min-w-[4.5rem] tabular-nums' : 'break-words'} ${textColor}`}
      {...props}
    />
  );
}

const MDXContentWithTheme: React.FC<{ children: React.ReactNode; contentKey?: string }> = ({
  children,
  contentKey,
}) => {
  const textColor = 'text-[var(--text-primary)]';
  const headingColor = 'text-brand-primary';
  const linkColor = 'text-brand-primary';
  const borderColor = 'border-brand-primary/20';

  const components = {
    h1: (props: HeadingProps) => (
      <MdxThemeHeading
        tag="h1"
        className={`mb-6 break-words border-b-2 border-brand-primary/40 pb-2 text-2xl font-bold tracking-tight sm:text-3xl ${headingColor}`}
        {...props}
      />
    ),
    h2: (props: HeadingProps) => (
      <MdxThemeHeading
        tag="h2"
        className={`mb-4 mt-8 break-words text-xl font-bold tracking-tight sm:text-2xl ${headingColor}`}
        {...props}
      />
    ),
    h3: (props: HeadingProps) => (
      <MdxThemeHeading
        tag="h3"
        className={`mb-3 mt-6 break-words text-lg font-bold tracking-tight sm:text-xl ${headingColor}`}
        {...props}
      />
    ),
    p: (props: ParagraphProps) => {
      const Tag = hasBlockChild(props.children) ? 'div' : 'p';
      return (
        <Tag
          className={`mb-5 break-words text-base leading-[1.65] tracking-normal sm:leading-[1.65] ${textColor}`}
          {...props}
        />
      );
    },
    ul: (props: ListProps) => <ul className={`my-4 list-disc space-y-2 pl-6 ${textColor}`} {...props} />,
    ol: (props: ListProps) => <ol className={`my-4 list-decimal space-y-2 pl-6 ${textColor}`} {...props} />,
    li: (props: ListItemProps) => (
      <li className={`mb-1 break-words text-base leading-7 sm:leading-8 ${textColor}`} {...props} />
    ),
    blockquote: (props: BlockquoteProps) => {
      const leading = getBlockquoteLeadingText(props.children);
      const variant = classifyBlockquote(leading);
      return <blockquote className={blockquoteClassName(variant)} {...props} />;
    },
    table: (props: TableProps) => {
      const columnCount = countMdxTableColumns(props.children);
      const wide = columnCount >= 5;
      return (
        <MdxWideTableContext.Provider value={wide}>
          <table
            className={`my-6 w-full border-collapse shadow-sm ${wide ? 'min-w-max' : ''}`}
            {...props}
          />
        </MdxWideTableContext.Provider>
      );
    },
    th: (props: TableCellProps) => <MdxTableTh borderColor={borderColor} {...props} />,
    td: (props: TableCellProps) => <MdxTableTd borderColor={borderColor} textColor={textColor} {...props} />,
    tr: (props: TableRowProps) => <tr className="even:bg-brand-surface/50" {...props} />,
    a: (props: AnchorProps) => <a className={`${linkColor} break-all underline`} {...props} />,
    strong: (props: React.HTMLAttributes<HTMLElement>) => (
      <strong className={`font-bold ${textColor}`} {...props} />
    ),
    em: (props: React.HTMLAttributes<HTMLElement>) => (
      <em className={`italic ${textColor}`} {...props} />
    ),
    Image: ImageWithOptimization,
    ImageOptimized: ImageWithOptimization,
    Callout,
    CalloutBox,
    Footnote,
    FootnoteRef,
    Code: CodeBlock,
    Quiz: (props: React.ComponentProps<typeof QuizComponent>) => (
      <Suspense fallback={diagramFallback}>
        <QuizComponent {...props} />
      </Suspense>
    ),
    SpiralMiniQuiz: (props: React.ComponentProps<typeof SpiralNodeMiniQuiz>) => (
      <Suspense fallback={diagramFallback}>
        <SpiralNodeMiniQuiz {...props} />
      </Suspense>
    ),
    Diagram: (props: React.ComponentProps<typeof DiagramComponent>) => (
      <Suspense fallback={diagramFallback}>
        <DiagramComponent {...props} />
      </Suspense>
    ),
    Highlight,
  };

  return (
    <MdxHeadingIdProvider resetKey={contentKey}>
      <MDXProvider components={components}>
        <div className="prose prose-invert w-full min-w-0 max-w-none overflow-x-auto rounded-lg bg-brand-secondary p-2 text-base leading-7 shadow-md transition-all duration-300 sm:p-4 sm:leading-8 md:p-6">
          <div className="mx-auto w-full min-w-0 max-w-[42.5rem]">
            {children}
          </div>
        </div>
      </MDXProvider>
    </MdxHeadingIdProvider>
  );
};

interface MDXContentProps {
  children: React.ReactNode;
  meta?: ArticleMeta | null;
  contentId?: string;
  mdxHeroFlags?: MdxHeroDisplayFlags | null;
}

const MDXContent: React.FC<MDXContentProps> = ({ children, meta, contentId, mdxHeroFlags }) => {
  const showAutoHero =
    Boolean(meta?.heroImage) && shouldShowAutoArticleHero(meta?.heroImage, mdxHeroFlags);
  const currentUrl =
    meta && contentId
      ? buildAbsoluteUrl(buildArticleCanonicalPath(meta, contentId), getSiteOrigin())
      : '';

  return (
    <>
      {meta && (
        <>
          <ArticleMetaTags meta={meta} url={currentUrl} />
          <ArticleJsonLd meta={meta} url={currentUrl} />
        </>
      )}

      {meta && <ArticleHeader meta={meta} />}

      <TableOfContents mode="collapsible-top" compact={true} />

      <div className="flex gap-6 lg:gap-8">
        <div className="min-w-0 w-full flex-1">
          <MDXContentWithTheme contentKey={contentId ?? meta?.slug}>
        {showAutoHero && meta?.heroImage ? <ArticleHero src={meta.heroImage} /> : null}
        {children}
      </MDXContentWithTheme>

          {meta && (
            <div className="mt-12">
              <RelatedArticles currentSlug={meta.slug} collapsed />
            </div>
          )}
        </div>

        <aside className="hidden w-56 shrink-0 lg:block" aria-label="記事の目次">
          <TableOfContents mode="sidebar" compact={true} />
        </aside>
      </div>
    </>
  );
};

export default MDXContent;
