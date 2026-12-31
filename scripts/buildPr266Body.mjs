import fs from 'node:fs';

const { WEEKLY_ARTICLE_DIGESTS, getArticleAnnounceDate } = await import(
  '../api/_lib/articlePublishSchedule.ts'
);
const mainTs = fs.readFileSync('/tmp/schedule-main-pr266.ts', 'utf8');

function hookInMain(week, id) {
  const start = mainTs.indexOf(`  '${week}': {`);
  const end = mainTs.indexOf("\n  '", start + 10);
  const block = mainTs.slice(start, end > start ? end : mainTs.length);
  const idIdx = block.indexOf(`id: '${id}'`);
  const m = block.slice(idIdx).match(/hook: '([^']*)'/);
  return m?.[1] ?? '?';
}

const intro = `## 概要

上様決定（2026-12-31）に従い、\`api/_lib/articlePublishSchedule.ts\` の週次ダイジェスト用 \`hook\` を **2027-W02（日曜送信 2027-01-10 JST）以降** の枠だけ、型「〈誰〉向け。〈読むと何がわかる／できる〉。〈一語〉。」（全角60〜90字）に書き換えました。**2027-W01（2027-01-03 送信分）は1文字も変更していません。**

上様指示（2026-12-31 17:46 JST）に従い、同一 ISO 週のメール内で書き出しが重複しないよう、読者別の言い回しをローテーションしています。

目付番照合（2026-12-31）で **要修正19件**（英語初出の「英語表記（カタカナ）」）について、該当 \`hook\` のみ差し替え済み。合格44件と2027-W01は変更なし。

## 集計

| 項目 | 値 |
|------|-----|
| 書き換えた枠 | **63**（ISO週 2027-W02〜W22） |
| 最初の送信日 | **2027-01-10** JST（digest 2027-W02） |
| 最後の送信日 | **2027-05-30** JST（digest 2027-W22） |

## 書き出しの種類ごとの件数（最終版）〔計測〕

| 書き出し | 件数 |
|---|---:|
| パイロット志望の初心者向け。 | 9 |
| これから空を目指す人に。 | 9 |
| 操縦士を志す初学者へ。 | 8 |
| 学科を始めたばかりの方向け。 | 8 |
| パイロットを目指す一歩目に。 | 8 |
| T-4前期課程の学生向け。 | 5 |
| T-4で基本操縦を学ぶ人へ。 | 5 |
| T-4前期の課程中の方に。 | 5 |
| T-4を修了した学生向け。 | 3 |
| T-4修了後に戦闘機動へ進む人へ。 | 3 |

## 2027-01-03 送信分を変えていないこと

1. PR差分で \`2027-W01\` の \`hook\` 無変更。
2. テスト \`keeps 2027-W01 digest hooks frozen...\` で3件固定。
3. テスト \`uses distinct hook openings within each rewrite-week digest\` で同一週内の書き出し重複を禁止。

## テスト（決まり26）

既存期待値の変更はなし。hook 字数・W01凍結・送信日アンカー・**同一週内の書き出し一意**のテストを追加。

## ローカル検証〔計測〕

\`test:run\` 1178 passed / \`test:golden\` 18 passed / \`type-check\` OK。

<details>
<summary>変更前後の対照表（全63件・最終 hook）</summary>

`;

const rows = ['| ISO週 | 紹介日 | 記事 | 変更前 | 変更後 |', '|---|---|---|---|---|'];
const weeks = Object.keys(WEEKLY_ARTICLE_DIGESTS)
  .filter((w) => w >= '2027-W02' && w <= '2027-W22')
  .sort();
for (const week of weeks) {
  for (const a of WEEKLY_ARTICLE_DIGESTS[week].articles) {
    const title = a.title.replace(/\|/g, '／');
    rows.push(
      `| ${week} | ${getArticleAnnounceDate(a)} | ${title} | ${hookInMain(week, a.id)} | ${a.hook} |`,
    );
  }
}

const out = `${intro}${rows.join('\n')}\n\n</details>\n`;
fs.writeFileSync('/tmp/pr266-body.md', out);
console.log('bytes', out.length);