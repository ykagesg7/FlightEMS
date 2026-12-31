import type { Plugin } from 'vite';
import { analyzeMdxHeroDisplayFlags } from './articleMdxHeroAnalysis';

function isArticleOrLessonMdx(id: string): boolean {
  return (
    id.includes('/content/articles/') ||
    id.includes('/content/lessons/') ||
    id.includes('/dev/mdx/')
  );
}

export function articleMdxHeroPlugin(): Plugin {
  return {
    name: 'article-mdx-hero-flags',
    enforce: 'pre',
    transform(code, id) {
      const cleanId = id.split('?')[0];
      if (!cleanId.endsWith('.mdx') || !isArticleOrLessonMdx(cleanId)) {
        return undefined;
      }
      if (code.includes('export const mdxHeroDisplayFlags')) {
        return undefined;
      }
      const flags = analyzeMdxHeroDisplayFlags(code);
      return {
        code: `${code}\nexport const mdxHeroDisplayFlags = ${JSON.stringify(flags)};\n`,
        map: null,
      };
    },
  };
}