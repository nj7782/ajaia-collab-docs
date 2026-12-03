import { describe, it, expect } from 'vitest';
import { htmlToTipTap, parseFile } from '../fileParser.js';

type TipTapNode = {
  type: string;
  attrs?: { level?: number };
  content?: TipTapNode[];
  text?: string;
  marks?: Array<{ type: string }>;
};

function parseDoc(json: string): TipTapNode {
  return JSON.parse(json) as TipTapNode;
}

function flattenText(node: TipTapNode): string {
  if (node.type === 'text') return node.text ?? '';
  if (node.type === 'hardBreak') return '\n';
  return (node.content ?? []).map(flattenText).join('');
}

function findNodes(node: TipTapNode, type: string): TipTapNode[] {
  const found: TipTapNode[] = [];
  if (node.type === type) found.push(node);
  for (const child of node.content ?? []) found.push(...findNodes(child, type));
  return found;
}

describe('htmlToTipTap / Markdown import', () => {
  it('keeps headings and paragraphs that follow a bullet list', async () => {
    const md = [
      '# Title',
      '',
      '- Alpha',
      '- Beta',
      '',
      '## After the list',
      '',
      'A paragraph after the list.',
    ].join('\n');

    const result = await parseFile('notes.md', Buffer.from(md));
    expect(result.success).toBe(true);

    const doc = parseDoc(result.content!);
    const types = (doc.content ?? []).map((n) => n.type);

    expect(types).toEqual(['heading', 'bulletList', 'heading', 'paragraph']);
    expect(doc.content![2].attrs?.level).toBe(2);
    expect(flattenText(doc.content![2])).toBe('After the list');
    expect(flattenText(doc.content![3])).toBe('A paragraph after the list.');
  });

  it('keeps headings and paragraphs that follow a numbered list', async () => {
    const md = [
      '1. First',
      '2. Second',
      '',
      '### Closing notes',
      '',
      'Still here after the ordered list.',
    ].join('\n');

    const result = await parseFile('ordered.md', Buffer.from(md));
    expect(result.success).toBe(true);

    const doc = parseDoc(result.content!);
    const types = (doc.content ?? []).map((n) => n.type);

    expect(types).toEqual(['orderedList', 'heading', 'paragraph']);
    expect(findNodes(doc, 'listItem')).toHaveLength(2);
    expect(flattenText(doc.content![1])).toBe('Closing notes');
    expect(flattenText(doc.content![2])).toBe('Still here after the ordered list.');
  });

  it('preserves spaces around bold and italic spans', async () => {
    const md = 'Please keep them **writing** every day and *reading* too.';
    const result = await parseFile('inline.md', Buffer.from(md));
    expect(result.success).toBe(true);

    const doc = parseDoc(result.content!);
    const paragraph = doc.content![0];
    expect(paragraph.type).toBe('paragraph');

    const joined = flattenText(paragraph);
    expect(joined).toBe('Please keep them writing every day and reading too.');
    expect(joined).not.toContain('themwriting');
    expect(joined).not.toContain('andreading');

    const bold = (paragraph.content ?? []).find(
      (n) => n.type === 'text' && n.marks?.some((m) => m.type === 'bold'),
    );
    const italic = (paragraph.content ?? []).find(
      (n) => n.type === 'text' && n.marks?.some((m) => m.type === 'italic'),
    );

    expect(bold?.text).toBe('writing');
    expect(italic?.text).toBe('reading');

    // Neighboring plain-text nodes must retain the separating spaces.
    const nodes = paragraph.content ?? [];
    const boldIndex = nodes.findIndex((n) => n === bold);
    const italicIndex = nodes.findIndex((n) => n === italic);
    expect(nodes[boldIndex - 1]?.text?.endsWith(' ')).toBe(true);
    expect(nodes[boldIndex + 1]?.text?.startsWith(' ')).toBe(true);
    expect(nodes[italicIndex - 1]?.text?.endsWith(' ')).toBe(true);
    expect(nodes[italicIndex + 1]?.text?.startsWith(' ')).toBe(true);
  });

  it('preserves spaces around underline spans from HTML/docx-style markup', () => {
    const html = '<p>Start <u>underlined</u> end</p>';
    const doc = parseDoc(htmlToTipTap(html));
    const paragraph = doc.content![0];
    const joined = flattenText(paragraph);

    expect(joined).toBe('Start underlined end');
    expect(joined).not.toContain('Startunderlined');
    expect(joined).not.toContain('underlinedend');

    const underline = (paragraph.content ?? []).find(
      (n) => n.type === 'text' && n.marks?.some((m) => m.type === 'underline'),
    );
    expect(underline?.text).toBe('underlined');
  });
});
