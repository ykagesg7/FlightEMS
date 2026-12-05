import type { Options } from '@mdx-js/rollup';
import rehypeKatex from 'rehype-katex';
import remarkCjkFriendly from 'remark-cjk-friendly';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';

type PluggableList = NonNullable<Options['remarkPlugins']>;

export const mdxRemarkPlugins: PluggableList = [remarkGfm, remarkCjkFriendly, remarkMath];
export const mdxRehypePlugins: PluggableList = [rehypeKatex];
