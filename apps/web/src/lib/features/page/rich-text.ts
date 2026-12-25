type Raw = {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: { type?: string; attrs?: Record<string, unknown> }[];
  content?: Raw[];
};

export type Piece =
  | {
      kind: 'text';
      text: string;
      bold: boolean;
      italic: boolean;
      strike: boolean;
      code: boolean;
      href: string | null;
    }
  | {
      kind: 'mention';
      label: string;
      entityId: string | null;
      slugId: string | null;
      anchorId: string | null;
      page: boolean;
    };

export type Line = { block: 'paragraph' | 'quote' | 'code' | 'item'; pieces: Piece[] };

const BLOCKS: Record<string, Line['block']> = {
  paragraph: 'paragraph',
  heading: 'paragraph',
  codeBlock: 'code'
};

const CONTAINERS: Record<string, Line['block']> = {
  blockquote: 'quote',
  listItem: 'item',
  taskItem: 'item'
};

export function readRichText(content: unknown): Line[] {
  const lines: Line[] = [];

  const walk = (node: Raw, block: Line['block'] | null) => {
    if (typeof node.text === 'string') {
      push(lines, block ?? 'paragraph', textPiece(node));
      return;
    }
    if (node.type === 'mention') {
      push(lines, block ?? 'paragraph', mentionPiece(node));
      return;
    }
    if (node.type === 'hardBreak') {
      lines.push({ block: block ?? 'paragraph', pieces: [] });
      return;
    }

    const container = node.type ? CONTAINERS[node.type] : undefined;
    if (container) {
      for (const child of node.content ?? []) walk(child, container);
      return;
    }

    const own = node.type ? BLOCKS[node.type] : undefined;
    if (own) {
      const use = block === 'quote' || block === 'item' ? block : own;
      lines.push({ block: use, pieces: [] });
      for (const child of node.content ?? []) walk(child, use);
      return;
    }

    for (const child of node.content ?? []) walk(child, block);
  };

  if (content && typeof content === 'object') walk(content as Raw, null);
  return lines.filter((line) => line.pieces.length > 0);
}

function push(lines: Line[], block: Line['block'], piece: Piece) {
  const last = lines[lines.length - 1];
  if (last && last.block === block) last.pieces.push(piece);
  else lines.push({ block, pieces: [piece] });
}

function textPiece(node: Raw): Piece {
  const marks = new Set((node.marks ?? []).map((mark) => mark.type));
  const link = (node.marks ?? []).find((mark) => mark.type === 'link');
  const href = link?.attrs?.href;
  return {
    kind: 'text',
    text: node.text ?? '',
    bold: marks.has('bold'),
    italic: marks.has('italic'),
    strike: marks.has('strike'),
    code: marks.has('code'),
    href: typeof href === 'string' ? href : null
  };
}

function mentionPiece(node: Raw): Piece {
  const attrs = node.attrs ?? {};
  const slug = attrs.slugId;
  const entity = attrs.entityId;
  const anchor = attrs.anchorId;
  return {
    kind: 'mention',
    label: String(attrs.label ?? attrs.entityId ?? ''),
    entityId: typeof entity === 'string' ? entity : null,
    slugId: typeof slug === 'string' ? slug : null,
    anchorId: typeof anchor === 'string' ? anchor : null,
    page: attrs.entityType === 'page'
  };
}

export function isEmptyRichText(content: unknown): boolean {
  return readRichText(content).length === 0;
}
