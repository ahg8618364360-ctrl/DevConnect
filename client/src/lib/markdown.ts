export type InlineNode =
  | { type: 'text'; text: string }
  | { type: 'code'; text: string }
  | { type: 'strong'; children: InlineNode[] }
  | { type: 'em'; children: InlineNode[] }
  | { type: 'strike'; children: InlineNode[] }
  | { type: 'link'; href: string; label: string };

export type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4; children: InlineNode[] }
  | { type: 'paragraph'; children: InlineNode[] }
  | { type: 'code'; language: string; code: string }
  | { type: 'blockquote'; lines: InlineNode[][] }
  | { type: 'list'; ordered: boolean; items: InlineNode[][] }
  | { type: 'table'; headers: InlineNode[][]; rows: InlineNode[][][] }
  | { type: 'hr' };

export function isSafeMarkdownLink(rawHref: string): boolean {
  const trimmed = rawHref.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function parseInlineMarkdown(input: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  let index = 0;

  const pushText = (text: string) => {
    if (!text) return;
    const prev = nodes[nodes.length - 1];
    if (prev && prev.type === 'text') {
      prev.text += text;
      return;
    }
    nodes.push({ type: 'text', text });
  };

  while (index < input.length) {
    // Inline code `...`
    if (input[index] === '`') {
      const close = input.indexOf('`', index + 1);
      if (close !== -1) {
        nodes.push({ type: 'code', text: input.slice(index + 1, close) });
        index = close + 1;
        continue;
      }
    }

    // Link [label](url)
    if (input[index] === '[') {
      const closeBracket = input.indexOf(']', index + 1);
      if (closeBracket !== -1 && input[closeBracket + 1] === '(') {
        const closeParen = input.indexOf(')', closeBracket + 2);
        if (closeParen !== -1) {
          const label = input.slice(index + 1, closeBracket);
          const href = input.slice(closeBracket + 2, closeParen).trim();
          if (label && isSafeMarkdownLink(href)) {
            nodes.push({ type: 'link', href, label });
            index = closeParen + 1;
            continue;
          }
        }
      }
    }

    // Bold **...** or __...__
    if (
      (input[index] === '*' && input[index + 1] === '*') ||
      (input[index] === '_' && input[index + 1] === '_')
    ) {
      const marker = input.slice(index, index + 2);
      const close = input.indexOf(marker, index + 2);
      if (close !== -1 && close > index + 2) {
        nodes.push({
          type: 'strong',
          children: parseInlineMarkdown(input.slice(index + 2, close)),
        });
        index = close + 2;
        continue;
      }
    }

    // Strikethrough ~~...~~
    if (input[index] === '~' && input[index + 1] === '~') {
      const close = input.indexOf('~~', index + 2);
      if (close !== -1 && close > index + 2) {
        nodes.push({
          type: 'strike',
          children: parseInlineMarkdown(input.slice(index + 2, close)),
        });
        index = close + 2;
        continue;
      }
    }

    // Italic *...* or _..._
    if (input[index] === '*' || input[index] === '_') {
      const marker = input[index];
      const close = input.indexOf(marker, index + 1);
      if (close !== -1 && close > index + 1) {
        nodes.push({
          type: 'em',
          children: parseInlineMarkdown(input.slice(index + 1, close)),
        });
        index = close + 1;
        continue;
      }
    }

    pushText(input[index]);
    index += 1;
  }

  return nodes;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

export function parseMarkdownDocument(source: string): MarkdownBlock[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block ```lang
    const fenceMatch = trimmed.match(/^```([a-zA-Z0-9_+-]*)/);
    if (fenceMatch) {
      const language = fenceMatch[1] ?? '';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length && lines[i].trim().startsWith('```')) {
        i += 1;
      }
      blocks.push({ type: 'code', language, code: codeLines.join('\n') });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // Headings # .. ####
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4;
      blocks.push({ type: 'heading', level, children: parseInlineMarkdown(headingMatch[2]) });
      i += 1;
      continue;
    }

    // GFM Table
    if (line.includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1])) {
      const headers = splitTableRow(line).map(parseInlineMarkdown);
      i += 2;
      const rows: InlineNode[][][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
        rows.push(splitTableRow(lines[i]).map(parseInlineMarkdown));
        i += 1;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: InlineNode[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        const content = lines[i].trim().replace(/^>\s?/, '');
        if (content) {
          quoteLines.push(parseInlineMarkdown(content));
        }
        i += 1;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    // Unordered or Ordered List
    const unorderedMatch = trimmed.match(/^[-*+]\s+(.+)$/);
    const orderedMatch = trimmed.match(/^\d+\.\s+(.+)$/);
    if (unorderedMatch || orderedMatch) {
      const ordered = Boolean(orderedMatch);
      const items: InlineNode[][] = [];
      while (i < lines.length) {
        const currentTrimmed = lines[i].trim();
        const match = ordered
          ? currentTrimmed.match(/^\d+\.\s+(.+)$/)
          : currentTrimmed.match(/^[-*+]\s+(.+)$/);
        if (!match) break;
        items.push(parseInlineMarkdown(match[1]));
        i += 1;
      }
      blocks.push({ type: 'list', ordered, items });
      continue;
    }

    // Paragraph (coalesce contiguous non-block lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i].trim();
      if (
        !cur ||
        cur.startsWith('```') ||
        /^#{1,4}\s+/.test(cur) ||
        cur.startsWith('>') ||
        /^[-*+]\s+/.test(cur) ||
        /^\d+\.\s+/.test(cur) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(cur)
      ) {
        break;
      }
      paraLines.push(cur);
      i += 1;
    }
    blocks.push({ type: 'paragraph', children: parseInlineMarkdown(paraLines.join(' ')) });
  }

  return blocks;
}

export function stripMarkdownToPlainText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~>-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function estimateReadingMinutes(markdown: string): number {
  const words = stripMarkdownToPlainText(markdown).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}
