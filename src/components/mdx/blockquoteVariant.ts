import React from 'react';

export type BlockquoteVariant = 'exam' | 'warning' | 'note';

const EXAM_PREFIX =
  /^(問[：:]?|問題|例題|Q[.:：]|設問)/u;

const WARNING_PREFIX = /^(警告|注意|危険|⚠️|⚠)/u;

function collectPlainText(node: React.ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(collectPlainText).join('');
  if (React.isValidElement(node)) {
    return collectPlainText(node.props.children);
  }
  return '';
}

/** First non-empty line of blockquote body, for semantic styling. */
export function getBlockquoteLeadingText(children: React.ReactNode): string {
  const full = collectPlainText(children).replace(/\r\n/g, '\n').trim();
  const firstLine = full.split('\n').find((line) => line.trim().length > 0) ?? '';
  return firstLine.trim();
}

export function classifyBlockquote(leadingText: string): BlockquoteVariant {
  const text = leadingText.trim();
  if (!text) return 'note';
  if (EXAM_PREFIX.test(text)) return 'exam';
  if (WARNING_PREFIX.test(text)) return 'warning';
  return 'note';
}

export function blockquoteClassName(variant: BlockquoteVariant): string {
  const base = 'my-6 rounded-r-lg p-4 break-words';
  switch (variant) {
    case 'exam':
      return `${base} border-l-4 border-brand-primary bg-brand-primary/10 text-[var(--text-primary)]`;
    case 'warning':
      return `${base} important-box border-l-4 border-hud-warning bg-hud-warning/10 text-[var(--text-primary)] shadow-sm`;
    case 'note':
    default:
      return `${base} border-l-2 border-[var(--semantic-border)] bg-brand-surface/40 text-[var(--text-primary)]`;
  }
}