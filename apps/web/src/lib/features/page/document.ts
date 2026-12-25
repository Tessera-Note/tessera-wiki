type Node = { type?: string; text?: string; content?: Node[] };

const BLOCKS = new Set([
  'paragraph',
  'heading',
  'blockquote',
  'codeBlock',
  'listItem',
  'taskItem',
  'tableRow'
]);

export type Heading = { level: number; text: string };

export function headings(content: unknown): Heading[] {
  const found: Heading[] = [];

  const visit = (node: Node | unknown) => {
    if (!node || typeof node !== 'object') return;
    const one = node as Node & { attrs?: { level?: unknown } };

    if (one.type === 'heading') {
      const text = plainText(one).trim();
      const level = Number(one.attrs?.level ?? 1);
      if (text) found.push({ level: Number.isFinite(level) ? level : 1, text });
      return;
    }
    for (const child of one.content ?? []) visit(child);
  };

  visit(content);
  return found;
}

export function plainText(content: unknown): string {
  const lines: string[] = [];
  let current = '';

  const visit = (node: Node | unknown) => {
    if (!node || typeof node !== 'object') return;
    const one = node as Node;

    if (typeof one.text === 'string') current += one.text;
    for (const child of one.content ?? []) visit(child);

    if (one.type && BLOCKS.has(one.type)) {
      lines.push(current.trim());
      current = '';
    }
  };

  visit(content);
  if (current.trim()) lines.push(current.trim());
  return lines.filter(Boolean).join('\n');
}
