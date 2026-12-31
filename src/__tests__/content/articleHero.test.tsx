import { render, screen } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { describe, expect, it } from 'vitest';
import ArticleHero from '../../components/mdx/ArticleHero';
import MDXContent from '../../components/mdx/MDXContent';
import type { ArticleMeta, MdxHeroDisplayFlags } from '../../types/articles';

const baseMeta: ArticleMeta = {
  title: 'Test article',
  slug: 'test-article',
  tags: [],
  heroImage: 'https://flight-lms.vercel.app/images/ContentImages/if-2-1-approach-overview-chart.jpg',
};

describe('ArticleHero', () => {
  it('renders decorative img with fixed dimensions and eager loading', () => {
    render(<ArticleHero src="/images/ContentImages/sample.jpg" />);
    const img = screen.getByRole('presentation', { hidden: true });
    expect(img).toHaveAttribute('alt', '');
    expect(img).toHaveAttribute('width', '1200');
    expect(img).toHaveAttribute('height', '630');
    expect(img).toHaveAttribute('loading', 'eager');
    expect(img).toHaveAttribute('fetchpriority', 'high');
    expect(img.className).toContain('max-w-full');
    expect(img.className).toContain('aspect-[1200/630]');
  });
});

describe('MDXContent auto hero', () => {
  const heroFlags: MdxHeroDisplayFlags = {
    hasLeadingBodyImage: false,
    bodyImageSrcs: [],
  };

  const manualFlags: MdxHeroDisplayFlags = {
    hasLeadingBodyImage: true,
    bodyImageSrcs: ['/images/ContentImages/debriefing-mentality.jpg'],
  };

  it('shows auto hero when flags allow it', () => {
    const { container } = render(
      <HelmetProvider>
        <MDXContent meta={baseMeta} mdxHeroFlags={heroFlags}>
          <h1>Body</h1>
        </MDXContent>
      </HelmetProvider>,
    );
    const imgs = container.querySelectorAll('figure img[alt=""]');
    expect(imgs).toHaveLength(1);
    expect(imgs[0]).toHaveAttribute('src', baseMeta.heroImage);
  });

  it('hides auto hero when the body starts with a manual image', () => {
    const { container } = render(
      <HelmetProvider>
        <MDXContent meta={baseMeta} mdxHeroFlags={manualFlags}>
          <h1>Body</h1>
        </MDXContent>
      </HelmetProvider>,
    );
    expect(container.querySelectorAll('figure img[alt=""]')).toHaveLength(0);
  });
});