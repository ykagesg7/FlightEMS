import React from 'react';

const HERO_WIDTH = 1200;
const HERO_HEIGHT = 630;

interface ArticleHeroProps {
  src: string;
}

/**
 * meta.heroImage を記事本文先頭に出す（装飾画像、拡大なし）。
 */
const ArticleHero: React.FC<ArticleHeroProps> = ({ src }) => (
  <figure className="my-6">
    <img
      src={src}
      alt=""
      role="presentation"
      width={HERO_WIDTH}
      height={HERO_HEIGHT}
      loading="eager"
      decoding="async"
      {...({ fetchpriority: 'high' } as React.ImgHTMLAttributes<HTMLImageElement>)}
      className="mx-auto block aspect-[1200/630] h-auto w-full max-w-full rounded-lg object-contain"
    />
  </figure>
);

export default ArticleHero;