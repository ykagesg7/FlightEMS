import { describe, expect, it } from 'vitest';
import { WITHDRAWN_ARTICLE_MESSAGE } from '../../constants/withdrawnArticleIds';
import {
  isWithdrawnArticleRouteParam,
  resolveWithdrawnArticleBasename,
} from '../../utils/withdrawnArticleRoute';
import { articleHrefForContentId } from '../../utils/articleCanonicalPath';
import articleMetas from 'virtual:articles-index';

describe('withdrawnArticleRoute', () => {
  it('resolves withdrawn canonical slugs to MDX basenames', () => {
    expect(resolveWithdrawnArticleBasename('analogy-thinking-1')).toBe('2.3.1_AnalogyThinking1');
    expect(resolveWithdrawnArticleBasename('/articles/analogy-thinking-1')).toBe(
      '2.3.1_AnalogyThinking1',
    );
    expect(resolveWithdrawnArticleBasename('millionaire-teaching-1')).toBe(
      '2.4.1_MillionaireTeaching1',
    );
    expect(isWithdrawnArticleRouteParam('analogy-thinking-1')).toBe(true);
  });

  it('still matches legacy withdrawn basenames', () => {
    expect(resolveWithdrawnArticleBasename('2.3.1_AnalogyThinking1')).toBe(
      '2.3.1_AnalogyThinking1',
    );
    expect(resolveWithdrawnArticleBasename('2.4.1_MillionaireTeaching1')).toBe(
      '2.4.1_MillionaireTeaching1',
    );
  });

  it('does not treat published articles as withdrawn', () => {
    expect(resolveWithdrawnArticleBasename('unconscious-success')).toBeNull();
    expect(resolveWithdrawnArticleBasename('1.1.1_UnconsciousSuccess')).toBeNull();
  });

  it('maps /learning ids to canonical hrefs for withdrawn articles', () => {
    expect(articleHrefForContentId('2.3.1_AnalogyThinking1', articleMetas)).toBe(
      '/articles/analogy-thinking-1',
    );
    expect(articleHrefForContentId('2.4.1_MillionaireTeaching1', articleMetas)).toBe(
      '/articles/millionaire-teaching-1',
    );
    expect(WITHDRAWN_ARTICLE_MESSAGE).toContain('精査中');
  });
});