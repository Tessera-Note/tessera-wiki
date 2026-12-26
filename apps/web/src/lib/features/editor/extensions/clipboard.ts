import { Extension, getHTMLFromFragment, type Editor } from '@tiptap/core';
import { getEmbedUrlAndProvider, htmlToMarkdown, markdownToHtml } from '@tessera/editor-ext';
import { DOMParser as SchemaParser, Slice, type Node } from '@tiptap/pm/model';
import { Plugin } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';

const COLUMN_WIDTH = 150;

export function playerFor(text: string): { src: string; provider: string } | null {
  const address = text.trim();
  if (!/^https?:\/\/\S+$/i.test(address)) return null;
  const { embedUrl: src, provider } = getEmbedUrlAndProvider(address);
  return provider === 'iframe' ? null : { src, provider };
}

export function isAddress(text: string): boolean {
  const address = text.trim();
  if (!address || /\s/.test(address)) return false;
  const whole = address.includes('://') ? address : `http://${address}`;
  return URL.canParse(whole) && /\.[^.]+$/.test(new URL(whole).hostname);
}

function sliceOfMarkdown(text: string, editor: Editor): Slice {
  const { body } = new DOMParser().parseFromString(
    markdownToHtml(text.replace(/\n+$/, '')),
    'text/html'
  );
  for (const cell of body.querySelectorAll<HTMLTableCellElement>('tr:first-child > *')) {
    if (cell.closest('table')?.rows[0] !== cell.parentElement) continue;
    cell.setAttribute('colwidth', Array(cell.colSpan).fill(COLUMN_WIDTH).join());
  }
  return SchemaParser.fromSchema(editor.schema).parseSlice(body, { preserveWhitespace: true });
}

const isList = ({ type }: Node) => ['bulletList', 'orderedList', 'taskList'].includes(type.name);
const isBlank = ({ type, children }: Node) =>
  type.name === 'paragraph' &&
  children.every((child) => child.type.name === 'hardBreak' || child.text?.trim() === '');

export const Clipboard = Extension.create({
  name: 'clipboard',
  priority: 120,

  addProseMirrorPlugins() {
    const { editor } = this;

    const paste = (view: EditorView, { clipboardData }: ClipboardEvent) => {
      if (!clipboardData || editor.isActive('codeBlock')) return false;
      const text = clipboardData.getData('text/plain');
      const source = clipboardData.getData('vscode-editor-data');
      const fromMarkdownFile = /"mode":\s*"markdown"/.test(source);

      if (!fromMarkdownFile) {
        if (!text || source || clipboardData.getData('text/html')) return false;
        const player = playerFor(text);
        if (player) return editor.chain().focus().setEmbed(player).run();
        const { shiftKey } = (view as unknown as { input: { shiftKey: boolean } }).input;
        if (shiftKey || isAddress(text)) return false;
      }

      const { tr } = view.state;
      tr.replaceSelection(sliceOfMarkdown(text, editor));
      view.dispatch(tr.scrollIntoView().setMeta('paste', true));
      return true;
    };

    return [
      new Plugin({
        props: {
          handlePaste: paste,

          transformPastedHTML: (html) =>
            html.includes('data-pm-slice') ? html : html.replace(/\sstyle="[^"]*"/gi, ''),

          transformPasted(slice) {
            const blocks = [...slice.content.content];
            while (blocks.length > 1 && isBlank(blocks.at(-1)!)) blocks.pop();
            if (blocks.length === slice.content.childCount) return slice;
            const content = slice.content.cut(
              0,
              blocks.reduce((size, block) => size + block.nodeSize, 0)
            );
            const openEnd = content.lastChild!.isLeaf ? 0 : Math.max(slice.openEnd, 1);
            return new Slice(content, slice.openStart, openEnd);
          },

          clipboardTextSerializer({ content }) {
            const lines = content.content.flatMap((node) => (isList(node) ? node.children : node));
            return lines.length > 1 && content.content.some(isList)
              ? htmlToMarkdown(getHTMLFromFragment(content, editor.schema))
              : content.textBetween(0, content.size, '\n\n');
          }
        }
      })
    ];
  }
});
