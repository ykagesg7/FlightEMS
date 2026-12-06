import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WITHDRAWN_ARTICLE_IDS } from '../../constants/withdrawnArticleIds';
import { articlePrettySlug } from '../../utils/articleCanonicalPath';
import { collectArticleMetas } from '../../../vite/articlesMeta';
import { prerenderArticlesPlugin } from '../../../vite/prerenderArticlesPlugin';

const repoRoot = process.cwd();

function runPrerenderInTempWorkspace(): string {
  const workspace = mkdtempSync(join(tmpdir(), 'prerender-articles-'));
  mkdirSync(join(workspace, 'src'), { recursive: true });
  symlinkSync(join(repoRoot, 'src/content'), join(workspace, 'src/content'));
  mkdirSync(join(workspace, 'dist'), { recursive: true });
  mkdirSync(join(workspace, 'api/_generated'), { recursive: true });
  writeFileSync(join(workspace, 'dist/index.html'), '<!doctype html><html><head><title>shell</title></head><body></body></html>');
  vi.spyOn(process, 'cwd').mockReturnValue(workspace);
  vi.spyOn(console, 'log').mockImplementation(() => {});
  (prerenderArticlesPlugin().closeBundle as () => void)();
  return workspace;
}

describe('prerenderArticlesPlugin', () => {
  const workspaces: string[] = [];

  afterEach(() => {
    vi.restoreAllMocks();
    for (const dir of workspaces.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('writes no article HTML for withdrawn articles under either basename or slug', () => {
    const workspace = runPrerenderInTempWorkspace();
    workspaces.push(workspace);
    const articlesDir = join(workspace, 'dist/articles');
    const metas = new Map(collectArticleMetas(join(repoRoot, 'src/content')).map((e) => [e.filename, e.meta]));

    const leaked = WITHDRAWN_ARTICLE_IDS.flatMap((id) => {
      const meta = metas.get(id);
      const keys = meta ? [id, articlePrettySlug(meta, id)] : [id];
      return keys.filter((key) => existsSync(join(articlesDir, key, 'index.html')));
    });

    expect(WITHDRAWN_ARTICLE_IDS.some((id) => metas.get(id)?.publishedAt)).toBe(true);
    expect(existsSync(join(articlesDir, '1.1.1_UnconsciousSuccess', 'index.html'))).toBe(true);
    expect(leaked).toEqual([]);
  });
});
