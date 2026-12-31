import fs from 'node:fs';
import { collectArticleMetas } from '../vite/articlesMeta.ts';

const { WEEKLY_ARTICLE_DIGESTS, getArticleAnnounceDate } = await import(
  '../api/_lib/articlePublishSchedule.ts'
);

const metaById = new Map(collectArticleMetas().map((e) => [e.filename, e]));
const lines = ['| ISO週 | 紹介日 | MDXパス | hook |', '|---|---|---|---|'];
for (const week of Object.keys(WEEKLY_ARTICLE_DIGESTS)
  .filter((w) => w >= '2027-W02' && w <= '2027-W22')
  .sort()) {
  for (const a of WEEKLY_ARTICLE_DIGESTS[week].articles) {
    const m = metaById.get(a.id);
    const rel = m ? `src/content/${m.dir}/${m.filename}.mdx` : `（不明: ${a.id}）`;
    lines.push(
      `| ${week} | ${getArticleAnnounceDate(a)} | ${rel} | ${a.hook.replace(/\|/g, '／')} |`,
    );
  }
}
const md = `# PR #266 週次 digest hook 最終版（書き出しバラし後）\n\n${lines.join('\n')}\n`;
fs.mkdirSync('/cursor/stores/bot', { recursive: true });
fs.writeFileSync('/cursor/stores/bot/hook266_final.md', md);