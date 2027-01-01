import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  analyzeMdxHeroDisplayFlags,
  AUTO_HERO_TARGET_CONTENT_IDS,
  collectAutoHeroShowCount,
  metaHeroImageFromSource,
  normalizeArticleImageUrl,
  shouldShowAutoArticleHero,
  shouldShowAutoArticleHeroFromSource,
} from './articleMdxHeroAnalysis';

describe('normalizeArticleImageUrl', () => {
  it('matches absolute and relative paths to the same public file', () => {
    const abs =
      'https://flight-lms.vercel.app/images/ContentImages/debriefing-mentality.jpg';
    const rel = '/images/ContentImages/debriefing-mentality.jpg';
    expect(normalizeArticleImageUrl(abs)).toBe(normalizeArticleImageUrl(rel));
  });
});

describe('article hero display flags', () => {
  it('detects a leading body Image and matching hero URLs', () => {
    const manual = `
export const meta = {
  title: 't',
  slug: 's',
  tags: [],
  heroImage: 'https://flight-lms.vercel.app/images/ContentImages/debriefing-mentality.jpg',
};
<Image src="/images/ContentImages/debriefing-mentality.jpg" alt="x" width={1200} height={630} />
# Title
`;
    const flags = analyzeMdxHeroDisplayFlags(manual);
    expect(flags.hasLeadingBodyImage).toBe(true);
    expect(shouldShowAutoArticleHero(metaHeroImageFromSource(manual), flags)).toBe(false);
  });

  it('shows auto hero when only meta.heroImage is set', () => {
    const heroOnly = `
export const meta = {
  title: 't',
  slug: 's',
  tags: [],
  heroImage: 'https://flight-lms.vercel.app/images/ContentImages/if-2-1-approach-overview-chart.jpg',
};
# Title
`;
    expect(shouldShowAutoArticleHeroFromSource(heroOnly, metaHeroImageFromSource(heroOnly))).toBe(
      true,
    );
  });

  it('suppresses auto hero when a mid-body Image matches heroImage', () => {
    const mid = `
export const meta = {
  title: 't',
  slug: 's',
  tags: [],
  heroImage: 'https://flight-lms.vercel.app/images/ContentImages/example.jpg',
};
# Title

paragraph

<Image src="/images/ContentImages/example.jpg" alt="diagram" width={800} height={400} />
`;
    const flags = analyzeMdxHeroDisplayFlags(mid);
    expect(flags.hasLeadingBodyImage).toBe(false);
    expect(shouldShowAutoArticleHero(metaHeroImageFromSource(mid), flags)).toBe(false);
  });
});

describe('repository MDX inventory', () => {
  function walkContentMdx(): { filename: string; dir: 'articles' | 'lessons'; source: string }[] {
    const root = join(process.cwd(), 'src/content');
    const out: { filename: string; dir: 'articles' | 'lessons'; source: string }[] = [];
    for (const dir of ['articles', 'lessons'] as const) {
      const folder = join(root, dir);
      for (const name of readdirSync(folder)) {
        if (!name.endsWith('.mdx')) continue;
        const source = readFileSync(join(folder, name), 'utf8');
        out.push({ filename: name.replace(/\.mdx$/, ''), dir, source });
      }
    }
    return out;
  }

  it('enables auto hero for exactly the 26 hero-only articles', () => {
    const inventory = walkContentMdx().map((entry) => ({
      filename: entry.filename,
      heroImage: metaHeroImageFromSource(entry.source),
      flags: analyzeMdxHeroDisplayFlags(entry.source),
    }));

    const autoShow = inventory.filter((entry) =>
      shouldShowAutoArticleHero(entry.heroImage, entry.flags),
    );
    expect(autoShow).toHaveLength(26);
    expect(collectAutoHeroShowCount(inventory)).toBe(26);

    const autoIds = autoShow.map((entry) => entry.filename).sort();
    expect(autoIds).toEqual([...AUTO_HERO_TARGET_CONTENT_IDS].sort());
  });

  it('does not auto-show hero on 1.3.3 (manual leading image)', () => {
    const source = readFileSync(
      join(process.cwd(), 'src/content/articles/1.3.3_DebriefingMentality.mdx'),
      'utf8',
    );
    const flags = analyzeMdxHeroDisplayFlags(source);
    expect(shouldShowAutoArticleHero(metaHeroImageFromSource(source), flags)).toBe(false);
  });

  it('never pairs auto hero with leading manual images across all MDX', () => {
    const violations: string[] = [];
    for (const entry of walkContentMdx()) {
      const hero = metaHeroImageFromSource(entry.source);
      const flags = analyzeMdxHeroDisplayFlags(entry.source);
      if (
        flags.hasLeadingBodyImage &&
        shouldShowAutoArticleHero(hero, flags)
      ) {
        violations.push(`${entry.dir}/${entry.filename}`);
      }
    }
    expect(violations).toEqual([]);
  });
});