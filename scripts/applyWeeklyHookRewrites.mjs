import fs from 'node:fs';
import data from './data/weekly-hook-rewrites-2027-w03-w22.json' with { type: 'json' };

const { WEEKLY_ARTICLE_DIGESTS } = await import('../api/_lib/articlePublishSchedule.ts');

const path = './api/_lib/articlePublishSchedule.ts';
let content = fs.readFileSync(path, 'utf8');
let replaced = 0;

const weeks = Object.keys(WEEKLY_ARTICLE_DIGESTS)
  .filter((w) => w >= '2027-W02' && w <= '2027-W22')
  .sort();

for (const week of weeks) {
  const weekStart = content.indexOf(`  '${week}': {`);
  if (weekStart < 0) throw new Error(`week not found: ${week}`);
  const nextWeekIdx = content.indexOf("\n  '", weekStart + 10);
  const weekEnd = nextWeekIdx > weekStart ? nextWeekIdx : content.length;
  let block = content.slice(weekStart, weekEnd);

  for (const article of WEEKLY_ARTICLE_DIGESTS[week].articles) {
    const key = `${week}|${article.id}`;
    const newHook = data[key];
    if (!newHook) throw new Error(`missing hook: ${key}`);
    if (article.hook === newHook) continue;

    const idIdx = block.indexOf(`id: '${article.id}'`);
    if (idIdx < 0) throw new Error(`id not in week block: ${key}`);
    const hookMatch = block.slice(idIdx).match(/hook: '([^']*)'/);
    if (!hookMatch) throw new Error(`hook not found: ${key}`);
    if (hookMatch[1] !== article.hook) {
      throw new Error(`hook mismatch for ${key}: expected ${article.hook}`);
    }
    const oldSnippet = `hook: '${hookMatch[1]}'`;
    const newSnippet = `hook: '${newHook.replace(/'/g, "\\'")}'`;
    block = block.replace(oldSnippet, newSnippet);
    replaced += 1;
  }

  content = content.slice(0, weekStart) + block + content.slice(weekEnd);
}

fs.writeFileSync(path, content);
console.log(`replaced ${replaced} hooks`);