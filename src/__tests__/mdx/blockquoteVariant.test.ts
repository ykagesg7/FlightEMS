import { describe, expect, it } from 'vitest';
import {
  classifyBlockquote,
  getBlockquoteLeadingText,
} from '../../components/mdx/blockquoteVariant';

describe('blockquoteVariant', () => {
  it('classifies exam-style openings', () => {
    expect(classifyBlockquote('問：次のうち正しいものは。')).toBe('exam');
    expect(classifyBlockquote('問 1. 距離の単位')).toBe('exam');
    expect(classifyBlockquote('問題　航法')).toBe('exam');
    expect(classifyBlockquote('Q. Which is correct?')).toBe('exam');
    expect(classifyBlockquote('例題　計算')).toBe('exam');
  });

  it('classifies warning-style openings', () => {
    expect(classifyBlockquote('注意：実運航では使用しない')).toBe('warning');
    expect(classifyBlockquote('警告 表示のみ')).toBe('warning');
    expect(classifyBlockquote('⚠️ 検証用')).toBe('warning');
    expect(classifyBlockquote('危険な操作')).toBe('warning');
  });

  it('defaults to note for general quotations', () => {
    expect(classifyBlockquote('注：補足説明')).toBe('note');
    expect(classifyBlockquote('※ 参考')).toBe('note');
    expect(classifyBlockquote('データ連携の前提')).toBe('note');
    expect(classifyBlockquote('立場の明示')).toBe('note');
    expect(classifyBlockquote('引用文')).toBe('note');
  });

  it('getBlockquoteLeadingText uses first non-empty line', () => {
    const leading = getBlockquoteLeadingText(['\n', '問：本文']);
    expect(leading).toBe('問：本文');
  });
});