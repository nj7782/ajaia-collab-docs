import mammoth from 'mammoth';
import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';
import { parseDocument } from 'htmlparser2';
import type { ChildNode, Element, Text } from 'domhandler';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_EXTENSIONS = ['.txt', '.md', '.docx'];

interface ParseResult {
  success: boolean;
  content?: string;
  error?: string;
}

type TipTapMark = { type: 'bold' | 'italic' | 'underline' };
type TipTapNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TipTapNode[];
  text?: string;
  marks?: TipTapMark[];
};

function getFileExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.');
  return lastDot === -1 ? '' : filename.substring(lastDot).toLowerCase();
}

function sanitizeContent(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      'p', 'br', 'strong', 'b', 'em', 'i', 'u',
      'h1', 'h2', 'h3', 'ul', 'ol', 'li', 'a', 'blockquote', 'code', 'pre',
    ],
    allowedAttributes: {
      a: ['href', 'target'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
  });
}

function isElement(node: ChildNode): node is Element {
  return node.type === 'tag';
}

function isText(node: ChildNode): node is Text {
  return node.type === 'text';
}

const MARK_TAGS: Record<string, TipTapMark['type']> = {
  strong: 'bold',
  b: 'bold',
  em: 'italic',
  i: 'italic',
  u: 'underline',
};

function addMark(marks: TipTapMark[], type: TipTapMark['type']): TipTapMark[] {
  if (marks.some((m) => m.type === type)) return marks;
  return [...marks, { type }];
}

/** Walk inline HTML nodes into TipTap text nodes, preserving surrounding whitespace. */
function collectInline(nodes: ChildNode[], marks: TipTapMark[] = []): TipTapNode[] {
  const out: TipTapNode[] = [];

  for (const node of nodes) {
    if (isText(node)) {
      // Keep surrounding spaces; only skip pure-empty strings.
      if (node.data.length > 0) {
        out.push(marks.length ? { type: 'text', text: node.data, marks } : { type: 'text', text: node.data });
      }
      continue;
    }

    if (!isElement(node)) continue;

    if (node.name === 'br') {
      out.push({ type: 'hardBreak' });
      continue;
    }

    const markType = MARK_TAGS[node.name];
    if (markType) {
      out.push(...collectInline(node.children, addMark(marks, markType)));
      continue;
    }

    // Unknown inline wrappers (a, span, code, …): lift children with current marks.
    out.push(...collectInline(node.children, marks));
  }

  return out;
}

function paragraphFromInline(inline: TipTapNode[]): TipTapNode {
  // Collapse runs of whitespace across adjacent text nodes for stable TipTap JSON,
  // but never strip a required space that sits next to a marked span.
  const content = inline.filter((n) => n.type !== 'text' || (n.text && n.text.length > 0));
  return content.length ? { type: 'paragraph', content } : { type: 'paragraph' };
}

function listItems(listEl: Element): TipTapNode[] {
  return listEl.children
    .filter(isElement)
    .filter((child) => child.name === 'li')
    .map((li) => {
      // List items may contain nested blocks; flatten inlines into a paragraph,
      // and keep nested lists as sibling blocks inside the listItem.
      const blocks: TipTapNode[] = [];
      let pendingInline: TipTapNode[] = [];

      const flushInline = () => {
        if (pendingInline.length) {
          blocks.push(paragraphFromInline(pendingInline));
          pendingInline = [];
        }
      };

      for (const child of li.children) {
        if (isElement(child) && (child.name === 'ul' || child.name === 'ol')) {
          flushInline();
          const items = listItems(child);
          if (items.length) {
            blocks.push({
              type: child.name === 'ul' ? 'bulletList' : 'orderedList',
              content: items,
            });
          }
        } else if (isElement(child) && child.name === 'p') {
          flushInline();
          blocks.push(paragraphFromInline(collectInline(child.children)));
        } else {
          pendingInline.push(...collectInline([child]));
        }
      }
      flushInline();

      if (!blocks.length) blocks.push({ type: 'paragraph' });
      return { type: 'listItem', content: blocks };
    })
    .filter((item) => {
      const first = item.content[0];
      return !(first.type === 'paragraph' && (!first.content || first.content.length === 0) && item.content.length === 1);
    });
}

function convertBlocks(nodes: ChildNode[]): TipTapNode[] {
  const blocks: TipTapNode[] = [];

  for (const node of nodes) {
    if (isText(node)) {
      const text = node.data.replace(/\s+/g, ' ').trim();
      if (text) blocks.push(paragraphFromInline([{ type: 'text', text }]));
      continue;
    }
    if (!isElement(node)) continue;

    const tag = node.name;

    if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
      const content = collectInline(node.children);
      if (content.length) {
        blocks.push({
          type: 'heading',
          attrs: { level: Number(tag[1]) },
          content,
        });
      }
      continue;
    }

    if (tag === 'p') {
      const content = collectInline(node.children);
      if (content.length) blocks.push(paragraphFromInline(content));
      continue;
    }

    if (tag === 'ul' || tag === 'ol') {
      const items = listItems(node);
      if (items.length) {
        blocks.push({
          type: tag === 'ul' ? 'bulletList' : 'orderedList',
          content: items,
        });
      }
      continue;
    }

    if (tag === 'blockquote' || tag === 'div' || tag === 'pre') {
      // Lift children as sibling blocks so structure after lists stays intact.
      blocks.push(...convertBlocks(node.children));
      continue;
    }

    if (tag === 'br') {
      blocks.push({ type: 'paragraph' });
      continue;
    }

    // Fallback: treat as a paragraph of inlines.
    const content = collectInline([node]);
    if (content.length) blocks.push(paragraphFromInline(content));
  }

  return blocks;
}

/** Sanitize HTML then convert to TipTap/ProseMirror JSON via a real DOM walk. */
export function htmlToTipTap(html: string): string {
  const sanitized = sanitizeContent(html);
  const dom = parseDocument(sanitized);
  const content = convertBlocks(dom.children);

  const doc: TipTapNode = {
    type: 'doc',
    content: content.length ? content : [{ type: 'paragraph', content: [{ type: 'text', text: ' ' }] }],
  };

  return JSON.stringify(doc);
}

function textToTipTap(text: string): string {
  const paragraphs = text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((block) => block.replace(/\n/g, ' ').trim())
    .filter(Boolean);

  const content: TipTapNode[] = paragraphs.length
    ? paragraphs.map((p) => ({ type: 'paragraph', content: [{ type: 'text', text: p }] }))
    : [{ type: 'paragraph', content: [{ type: 'text', text: ' ' }] }];

  return JSON.stringify({ type: 'doc', content });
}

export function validateFile(
  filename: string,
  size: number,
  _mimetype?: string,
): { valid: boolean; error?: string } {
  const ext = getFileExtension(filename);

  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return {
      valid: false,
      error: `Unsupported file type: ${ext || 'unknown'}. Allowed types: ${ALLOWED_EXTENSIONS.join(', ')}`,
    };
  }

  if (size > MAX_FILE_SIZE) {
    return {
      valid: false,
      error: `File too large: ${(size / 1024 / 1024).toFixed(2)} MB. Maximum size: 5 MB`,
    };
  }

  return { valid: true };
}

export async function parseFile(filename: string, buffer: Buffer): Promise<ParseResult> {
  const ext = getFileExtension(filename);

  try {
    switch (ext) {
      case '.txt': {
        const text = buffer.toString('utf-8');
        return { success: true, content: textToTipTap(text) };
      }

      case '.md': {
        const markdown = buffer.toString('utf-8');
        const html = await marked.parse(markdown, { gfm: true });
        return { success: true, content: htmlToTipTap(html) };
      }

      case '.docx': {
        const result = await mammoth.convertToHtml({ buffer });
        if (result.messages.some((m) => m.type === 'error')) {
          return { success: false, error: 'Failed to parse .docx file: file may be corrupted' };
        }
        return { success: true, content: htmlToTipTap(result.value) };
      }

      default:
        return { success: false, error: `Unsupported file type: ${ext}` };
    }
  } catch (error) {
    return {
      success: false,
      error: `Failed to parse file: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

export { MAX_FILE_SIZE, ALLOWED_EXTENSIONS };
