import { type MdxHeroDisplayFlags, shouldShowAutoArticleHero } from '../src/utils/articleHeroDisplayLogic';
import { extractMetaObjectText, parseArticleMeta } from './articlesMeta';

export type { MdxHeroDisplayFlags };
export { normalizeArticleImageUrl, shouldShowAutoArticleHero } from '../src/utils/articleHeroDisplayLogic';

export function mdxBodyAfterMeta(source: string): string {
  const objText = extractMetaObjectText(source);
  if (!objText) return source;
  const start = source.indexOf(objText);
  if (start < 0) return source;
  return source.slice(start + objText.length).replace(/^\s*;?/, '');
}

function trimLeadingNoise(body: string): string {
  let rest = body.trimStart();
  for (;;) {
    const comment = rest.match(/^\{\/\*[\s\S]*?\*\/\}\s*/);
    if (comment) {
      rest = rest.slice(comment[0].length).trimStart();
      continue;
    }
    break;
  }
  return rest;
}

export function hasLeadingBodyImageElement(body: string): boolean {
  const trimmed = trimLeadingNoise(body);
  return /^<Image[\s>/]/i.test(trimmed);
}

const IMAGE_SRC_PATTERNS = [
  /<Image\b[^>]*\bsrc\s*=\s*"([^"]+)"/gi,
  /<Image\b[^>]*\bsrc\s*=\s*'([^']+)'/gi,
  /<Image\b[^>]*\bsrc\s*=\s*\{\s*"([^"]+)"\s*\}/gi,
  /<Image\b[^>]*\bsrc\s*=\s*\{\s*'([^']+)'\s*\}/gi,
  /<Image\b[^>]*\bsrc\s*=\s*\{\s*`([^`]+)`\s*\}/gi,
];

export function extractBodyImageSrcs(body: string): string[] {
  const srcs: string[] = [];
  for (const pattern of IMAGE_SRC_PATTERNS) {
    pattern.lastIndex = 0;
    let match = pattern.exec(body);
    while (match) {
      const captured = match[1];
      if (captured) srcs.push(captured);
      match = pattern.exec(body);
    }
  }
  return srcs;
}

export function analyzeMdxHeroDisplayFlags(source: string): MdxHeroDisplayFlags {
  const body = mdxBodyAfterMeta(source);
  return {
    hasLeadingBodyImage: hasLeadingBodyImageElement(body),
    bodyImageSrcs: extractBodyImageSrcs(body),
  };
}

export function shouldShowAutoArticleHeroFromSource(
  source: string,
  heroImage?: string,
): boolean {
  if (!heroImage) return false;
  const flags = analyzeMdxHeroDisplayFlags(source);
  return shouldShowAutoArticleHero(heroImage, flags);
}

/** Known 26 slugs / filenames that should receive auto hero (案A inventory). */
export const AUTO_HERO_TARGET_CONTENT_IDS = [
  '1.3.4_ShurabaMentality',
  '1.3.5_ResultsAreEverything',
  '1.3.6_BlessingAndAdmonition',
  '2.2.4_LogicalPresentation4',
  'IF-2-1_ApproachOverview_Chart',
  'IF-2-2_Holding',
  'IF-2-3_InitialIntermediate_Alignment',
  'IF-2-4_Nonprecision_MDA',
  'IF-2-5_Precision_DA',
  'IF-2-6_MissedApproach_Review',
  'IFF-1_Range_HCA_AA',
  'IFF-2_Pursuit_LOSR',
  'IFF-3_TurnCircle_Energy',
  'IFF-4_ControlZone_AssessmentWindow',
  'IFF-5_OffensiveBFM',
  'IFF-6_DefensiveBFM',
  'NAV-1-1_Pilotage_DeadReckoning',
  'NAV-1-2_wind-triangle',
  'NAV-1-3_FlightPlanning',
  'NAV-1-4_Pilotage_PositionFix',
  'NAV-1-5_RadioNavigation',
  'NAV-1-6_Airspace_VFRNavigation',
  'NIGHT-1-1_NightVision',
  'NIGHT-1-2_AirportLights_Taxi',
  'NIGHT-1-3_NightTakeoff_Landing',
  'NIGHT-1-4_NightEmergency_Lost',
] as const;

export function collectAutoHeroShowCount(
  entries: { filename: string; heroImage?: string; flags: MdxHeroDisplayFlags }[],
): number {
  return entries.filter((entry) => shouldShowAutoArticleHero(entry.heroImage, entry.flags)).length;
}

export function metaHeroImageFromSource(source: string): string | undefined {
  const parsed = parseArticleMeta(source);
  return typeof parsed?.heroImage === 'string' ? parsed.heroImage : undefined;
}