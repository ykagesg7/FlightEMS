export interface MdxHeroDisplayFlags {
  hasLeadingBodyImage: boolean;
  bodyImageSrcs: string[];
}

/** Public path key for comparing heroImage and body Image src (absolute vs relative). */
export function normalizeArticleImageUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  const withoutQuery = trimmed.split('?')[0]?.split('#')[0] ?? trimmed;
  try {
    if (/^https?:\/\//i.test(withoutQuery)) {
      return new URL(withoutQuery).pathname.toLowerCase();
    }
  } catch {
    // fall through for malformed absolute URLs
  }
  const path = withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`;
  return path.toLowerCase();
}

export function bodySuppressesAutoHeroImage(
  heroImage: string | undefined,
  flags: MdxHeroDisplayFlags,
): boolean {
  if (flags.hasLeadingBodyImage) return true;
  if (!heroImage) return false;
  const heroKey = normalizeArticleImageUrl(heroImage);
  if (!heroKey) return false;
  return flags.bodyImageSrcs.some((src) => normalizeArticleImageUrl(src) === heroKey);
}

export function shouldShowAutoArticleHero(
  heroImage: string | undefined,
  flags: MdxHeroDisplayFlags | null | undefined,
): boolean {
  if (!heroImage || !flags) return false;
  return !bodySuppressesAutoHeroImage(heroImage, flags);
}