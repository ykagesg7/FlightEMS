import { compile } from '@mdx-js/mdx';
import { describe, expect, it } from 'vitest';
import { mdxRehypePlugins, mdxRemarkPlugins } from './mdxPipeline';

async function compileMdx(source: string): Promise<string> {
  const file = await compile(source, {
    remarkPlugins: mdxRemarkPlugins,
    rehypePlugins: mdxRehypePlugins,
  });
  return String(file);
}

// Lines that shipped with visible ** before #108 / #111 hand-rewrote them to <strong>.
const regressions = [
  'コヴィー博士の『７つの習慣』の第４の習慣**「Win-Winを考える」**は、そのチンケな競争心を根っこから覆す。',
  '僚機を見失ったときの緊急離脱手順**「Lost Wingman」**と、飛行安全（SOF）の危機を即座に停止させる**「Knock-It-Off（KIO）」**ばハックしていくばい！',
  'これこそが**「Win-Win（自分も勝ち、相手も勝つ）」**の到達点たい。',
];

describe('MDX pipeline', () => {
  it.each(regressions)('renders ** next to Japanese punctuation as <strong>: %s', async (line) => {
    const js = await compileMdx(line);
    expect(js).not.toContain('**');
    expect(js).toContain('_components.strong');
  });
});
