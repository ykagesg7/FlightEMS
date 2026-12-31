import { describe, expect, it } from 'vitest';
import { collectArticleMetas } from '../../../vite/articlesMeta';
import {
  getArticleAnnounceDate,
  listArticlesForPublishSync,
  listScheduledArticles,
  WEEKLY_ARTICLE_DIGESTS,
  WEEKLY_DIGEST_HOOK_REWRITE_FROM_ISO_WEEK,
} from '../../../api/_lib/articlePublishSchedule';
import { getJstWeekday, getNextIsoWeekJst } from '../../../api/_lib/cohortWeek';
import { isWithdrawnArticle } from '../../constants/withdrawnArticleIds';

const W41_PLUS_WEEKS = ['2026-W41', '2026-W42', '2026-W43', '2026-W44', '2026-W45', '2026-W46'];

function weekdayJstFromPublishDate(publishDate: string): number {
  const [y, m, d] = publishDate.split('-').map(Number);
  return getJstWeekday(new Date(Date.UTC(y, m - 1, d, 3, 0, 0)));
}

function weekdayJstFromScheduledArticle(article: {
  publishDate: string;
  announceDate?: string;
}): number {
  return weekdayJstFromPublishDate(getArticleAnnounceDate(article));
}

function mentalityArticleIds(): Set<string> {
  return new Set(
    collectArticleMetas()
      .filter((entry) => entry.dir === 'articles')
      .map((entry) => entry.filename),
  );
}

const FROZEN_2027_W01_HOOKS: Record<string, string> = {
  '1.1.1_UnconsciousSuccess': '関心の輪と影響の輪を、太宰府の左遷で噛み砕く。',
  'PPL-1-2-5_CarburetorMixture':
    '空気と燃料の黄金比を外すとエンジンは止まる。リーン操作とキャブ・アイシングの恐怖を見抜け。',
  'NAV-1-2_wind-triangle':
    '機体・風・航跡の三本矢。横風には機首を風上へ向けてコースを保て。',
};

const ALLOWED_HOOK_OPENINGS = [
  'パイロット志望の初心者向け。',
  'これから空を目指す人に。',
  '操縦士を志す初学者へ。',
  '学科を始めたばかりの方向け。',
  'パイロットを目指す一歩目に。',
  'T-4前期課程の学生向け。',
  'T-4で基本操縦を学ぶ人へ。',
  'T-4前期の課程中の方に。',
  'T-4を修了した学生向け。',
  'T-4修了後に戦闘機動へ進む人へ。',
] as const;

function hookOpeningLine(hook: string): string {
  const i = hook.indexOf('。');
  expect(i, hook).toBeGreaterThan(0);
  return hook.slice(0, i + 1);
}

function sundayJstSendDateForDigestIsoWeek(isoWeek: string): string {
  for (
    let t = Date.parse('2026-12-20T08:00:00+09:00');
    t <= Date.parse('2027-06-15T08:00:00+09:00');
    t += 86400000
  ) {
    const day = new Date(t);
    if (getJstWeekday(day) !== 0) continue;
    if (getNextIsoWeekJst(day) !== isoWeek) continue;
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo' }).format(day);
  }
  throw new Error(`no Sunday send date for ${isoWeek}`);
}

describe('api/lib/articlePublishSchedule', () => {
  it('anchors hook rewrite from 2027-W02 (Sunday send 2027-01-10 JST)', () => {
    expect(WEEKLY_DIGEST_HOOK_REWRITE_FROM_ISO_WEEK).toBe('2027-W02');
    expect(sundayJstSendDateForDigestIsoWeek('2027-W02')).toBe('2027-01-10');
    expect(sundayJstSendDateForDigestIsoWeek('2027-W22')).toBe('2027-05-30');
  });

  it('keeps 2027-W01 digest hooks frozen for the 2027-01-03 New Year send', () => {
    const digest = WEEKLY_ARTICLE_DIGESTS['2027-W01'];
    expect(digest).toBeDefined();
    for (const article of digest!.articles) {
      expect(article.hook).toBe(FROZEN_2027_W01_HOOKS[article.id]);
    }
  });

  it('uses 60–90 character hooks from 2027-W02 through 2027-W22', () => {
    const weeks = Object.keys(WEEKLY_ARTICLE_DIGESTS)
      .filter((w) => w >= WEEKLY_DIGEST_HOOK_REWRITE_FROM_ISO_WEEK && w <= '2027-W22')
      .sort();
    expect(weeks.length).toBe(21);
    for (const week of weeks) {
      for (const article of WEEKLY_ARTICLE_DIGESTS[week].articles) {
        const len = article.hook.length;
        expect(len, `${week} ${article.id}`).toBeGreaterThanOrEqual(60);
        expect(len, `${week} ${article.id}`).toBeLessThanOrEqual(90);
        expect(ALLOWED_HOOK_OPENINGS as readonly string[]).toContain(
          hookOpeningLine(article.hook),
        );
        expect(article.hook).not.toMatch(/あんさん|そなた|しろ。|ばい。/);
      }
    }
  });

  it('uses distinct hook openings within each rewrite-week digest (no duplicates per email)', () => {
    const weeks = Object.keys(WEEKLY_ARTICLE_DIGESTS)
      .filter((w) => w >= WEEKLY_DIGEST_HOOK_REWRITE_FROM_ISO_WEEK && w <= '2027-W22')
      .sort();
    for (const week of weeks) {
      const openings = WEEKLY_ARTICLE_DIGESTS[week].articles.map((a) => hookOpeningLine(a.hook));
      expect(new Set(openings).size, week).toBe(openings.length);
    }
  });

  it('keeps publishDate in sync with MDX meta.publishedAt for every scheduled id', () => {
    const metas = collectArticleMetas();
    const byFilename = new Map(metas.map((entry) => [entry.filename, entry.meta]));

    for (const article of listScheduledArticles()) {
      const meta = byFilename.get(article.id);
      expect(meta, `missing MDX for ${article.id}`).toBeDefined();
      expect(meta?.publishedAt).toBe(article.publishDate);
    }
  });

  it('does not list withdrawn ids on the schedule', () => {
    for (const article of listScheduledArticles()) {
      expect(isWithdrawnArticle(article.id)).toBe(false);
    }
  });

  it('uses Sun mentality + Wed·Fri CP/FN from W41 (W41 has no Sunday slot)', () => {
    const mentality = mentalityArticleIds();
    for (const weekKey of W41_PLUS_WEEKS) {
      const digest = WEEKLY_ARTICLE_DIGESTS[weekKey];
      expect(digest, weekKey).toBeDefined();
      for (const article of digest.articles) {
        const wd = weekdayJstFromScheduledArticle(article);
        if (wd === 0) {
          expect(mentality.has(article.id)).toBe(true);
        } else {
          expect([3, 5]).toContain(wd);
          expect(mentality.has(article.id)).toBe(false);
        }
      }
    }
  });

  it('excludes syncPublish:false rows from publish-sync list', () => {
    const syncIds = new Set(listArticlesForPublishSync().map((a) => a.id));
    const emailOnly = listScheduledArticles().filter((a) => a.syncPublish === false);
    expect(emailOnly.length).toBeGreaterThan(0);
    for (const article of emailOnly) {
      expect(syncIds.has(article.id)).toBe(false);
      expect(article.announceDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(getArticleAnnounceDate(article)).toBe(article.announceDate);
    }
    // Existing drip reservations stay on the sync list (W41–W44 mentality + CP/FN only)
    expect(syncIds.has('1.1.5_SeekFirstToUnderstand')).toBe(true);
    expect(syncIds.has('FMT-1-5_LeadChange')).toBe(true);
    // W45–W48 immediate publish: excluded from publish-sync
    for (const id of [
      'FMT-1-7_TrailFamily',
      'FMT-1-8_Rejoin',
      '1.1.7_SharpenTheSaw',
      'FMT-1-9_TacticalLAB',
      'FMT-1-10_LostWingman',
      'L1-Q4-1_MichizaneBriefing',
      'L1-Q3-1_PathToPilot',
      'IF-1-2_PartialPanel',
      'IF-1-3_IMC_Scan',
      'IF-1-4_Attitude_Turns',
      'IF-1-5_AirData_CrossCheck',
    ]) {
      expect(syncIds.has(id)).toBe(false);
    }
  });

  it('keeps W47–W50 Wednesday refeatures on announceDate (not drip publishDate)', () => {
    const expected = {
      '2026-W47': { id: 'PPL-5-3-2_MedicalCertificateBasics', announce: '2026-11-18' },
      '2026-W48': { id: 'PPL-1-1-7_VnDiagram', announce: '2026-11-25' },
      '2026-W49': { id: 'PPL-2-3-2_MetarTafAndWeatherReports', announce: '2026-12-02' },
      '2026-W50': { id: 'PPL-1-2-1_GyroBasics', announce: '2026-12-09' },
    };
    for (const [week, want] of Object.entries(expected)) {
      const digest = WEEKLY_ARTICLE_DIGESTS[week];
      expect(digest, week).toBeDefined();
      const row = digest.articles.find((a) => a.id === want.id);
      expect(row, `${week} ${want.id}`).toBeDefined();
      expect(row?.syncPublish).toBe(false);
      expect(row?.announceDate).toBe(want.announce);
      expect(weekdayJstFromPublishDate(row!.announceDate!)).toBe(3);
    }
    // L1-Q4-2 immediate publish: Sunday mail announce, no drip sync
    const l1q42 = listScheduledArticles().find((a) => a.id === 'L1-Q4-2_AviatorMindset');
    expect(l1q42).toBeDefined();
    expect(l1q42?.syncPublish).toBe(false);
    expect(l1q42?.announceDate).toBe('2026-11-29');
    expect(l1q42?.publishDate).toBe('2026-10-30');
    expect(weekdayJstFromPublishDate(l1q42!.announceDate!)).toBe(0);
    expect(listArticlesForPublishSync().some((a) => a.id === 'L1-Q4-2_AviatorMindset')).toBe(
      false,
    );

    // IF-1-1 immediate publish: Friday mail announce (W47), no drip sync
    const if11 = listScheduledArticles().find((a) => a.id === 'IF-1-1_TrustInstruments');
    expect(if11).toBeDefined();
    expect(if11?.syncPublish).toBe(false);
    expect(if11?.announceDate).toBe('2026-11-20');
    expect(if11?.publishDate).toBe('2026-10-30');
    expect(weekdayJstFromPublishDate(if11!.announceDate!)).toBe(5);
    expect(listArticlesForPublishSync().some((a) => a.id === 'IF-1-1_TrustInstruments')).toBe(
      false,
    );

    // IF-1-2 immediate publish: Friday mail announce (W48), no drip sync
    const if12 = listScheduledArticles().find((a) => a.id === 'IF-1-2_PartialPanel');
    expect(if12).toBeDefined();
    expect(if12?.syncPublish).toBe(false);
    expect(if12?.announceDate).toBe('2026-11-27');
    expect(if12?.publishDate).toBe('2026-11-01');
    expect(weekdayJstFromPublishDate(if12!.announceDate!)).toBe(5);
    expect(listArticlesForPublishSync().some((a) => a.id === 'IF-1-2_PartialPanel')).toBe(false);

    // IF-1-3 immediate publish: Friday mail announce (W49), no drip sync
    const if13 = listScheduledArticles().find((a) => a.id === 'IF-1-3_IMC_Scan');
    expect(if13).toBeDefined();
    expect(if13?.syncPublish).toBe(false);
    expect(if13?.announceDate).toBe('2026-12-04');
    expect(if13?.publishDate).toBe('2026-11-08');
    expect(weekdayJstFromPublishDate(if13!.announceDate!)).toBe(5);
    expect(listArticlesForPublishSync().some((a) => a.id === 'IF-1-3_IMC_Scan')).toBe(false);

    // IF-1-4 immediate publish: mail announce same day (W50), no drip sync
    const if14 = listScheduledArticles().find((a) => a.id === 'IF-1-4_Attitude_Turns');
    expect(if14).toBeDefined();
    expect(if14?.syncPublish).toBe(false);
    expect(if14?.announceDate).toBe('2026-11-11');
    expect(if14?.publishDate).toBe('2026-11-11');
    expect(weekdayJstFromPublishDate(if14!.announceDate!)).toBe(3);
    expect(listArticlesForPublishSync().some((a) => a.id === 'IF-1-4_Attitude_Turns')).toBe(false);

    // IF-1-5 immediate publish: mail announce same day (W50), no drip sync
    const if15 = listScheduledArticles().find((a) => a.id === 'IF-1-5_AirData_CrossCheck');
    expect(if15).toBeDefined();
    expect(if15?.syncPublish).toBe(false);
    expect(if15?.announceDate).toBe('2026-11-11');
    expect(if15?.publishDate).toBe('2026-12-18');
    expect(weekdayJstFromPublishDate(if15!.announceDate!)).toBe(3);
    expect(listArticlesForPublishSync().some((a) => a.id === 'IF-1-5_AirData_CrossCheck')).toBe(
      false,
    );
  });

  it('keeps Sunday digest announce dates for W46–W49 after W45–W48 immediate publish', () => {
    const expectedByWeek: Record<string, Record<string, string>> = {
      '2026-W46': {
        '1.1.7_SharpenTheSaw': '2026-11-08',
        'FMT-1-9_TacticalLAB': '2026-11-11',
        'FMT-1-10_LostWingman': '2026-11-13',
      },
      '2026-W47': {
        'L1-Q4-1_MichizaneBriefing': '2026-11-15',
        'PPL-5-3-2_MedicalCertificateBasics': '2026-11-18',
        'IF-1-1_TrustInstruments': '2026-11-20',
      },
      '2026-W48': {
        'L1-Q3-1_PathToPilot': '2026-11-22',
        'PPL-1-1-7_VnDiagram': '2026-11-25',
        'IF-1-2_PartialPanel': '2026-11-27',
      },
      '2026-W49': {
        'L1-Q4-2_AviatorMindset': '2026-11-29',
        'PPL-2-3-2_MetarTafAndWeatherReports': '2026-12-02',
        'IF-1-3_IMC_Scan': '2026-12-04',
      },
      '2026-W50': {
        '1.3.7_OodaKeepTheLoopMoving': '2026-12-06',
        'PPL-1-2-1_GyroBasics': '2026-12-09',
        'IF-1-4_Attitude_Turns': '2026-11-11',
        'IF-1-5_AirData_CrossCheck': '2026-11-11',
      },
    };
    for (const [week, wantById] of Object.entries(expectedByWeek)) {
      const digest = WEEKLY_ARTICLE_DIGESTS[week];
      expect(digest, week).toBeDefined();
      for (const [id, announce] of Object.entries(wantById)) {
        const row = digest!.articles.find((a) => a.id === id);
        expect(row, `${week} ${id}`).toBeDefined();
        expect(getArticleAnnounceDate(row!)).toBe(announce);
      }
    }
  });
});
