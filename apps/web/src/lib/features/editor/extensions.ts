import { StarterKit } from '@tiptap/starter-kit';
import { TextAlign } from '@tiptap/extension-text-align';
import { Superscript } from '@tiptap/extension-superscript';
import Subscript from '@tiptap/extension-subscript';
import { Typography } from '@tiptap/extension-typography';
import { TextStyle } from '@tiptap/extension-text-style';
import { Color } from '@tiptap/extension-color';
import { Youtube } from '@tiptap/extension-youtube';
import { TaskList, TaskItem } from '@tiptap/extension-list';
import {
  Attachment,
  BaseEmbed,
  Callout,
  Column,
  Columns,
  Comment,
  CustomCodeBlock,
  CustomTable,
  Details,
  DetailsContent,
  DetailsSummary,
  Drawio,
  Embed,
  Excalidraw,
  Heading,
  Highlight,
  Indent,
  LinkExtension,
  MathBlock,
  MathInline,
  Mention,
  PageBreak,
  SearchAndReplace,
  Status,
  Subpages,
  TableCell,
  TableDndExtension,
  TableHandleCommandsExtension,
  TableHeader,
  TableHeaderPin,
  TableReadonlySort,
  TableRow,
  TableView,
  TiptapAudio,
  TiptapImage,
  TiptapPdf,
  TiptapVideo,
  TrailingNode,
  TransclusionReference,
  TransclusionSource,
  UniqueID
} from '@tessera/editor-ext';
import { CharacterCount, Selection } from '@tiptap/extensions';
import clojure from 'highlight.js/lib/languages/clojure';
import dockerfile from 'highlight.js/lib/languages/dockerfile';
import elixir from 'highlight.js/lib/languages/elixir';
import erlang from 'highlight.js/lib/languages/erlang';
import fortran from 'highlight.js/lib/languages/fortran';
import haskell from 'highlight.js/lib/languages/haskell';
import plaintext from 'highlight.js/lib/languages/plaintext';
import powershell from 'highlight.js/lib/languages/powershell';
import scala from 'highlight.js/lib/languages/scala';
import { common, createLowlight } from 'lowlight';
import { AutoJoiner } from './extensions/auto-joiner';
import { CleanStyles } from './extensions/clean-styles';
import { DocumentDirection } from './extensions/direction';
import { MarkdownClipboard } from './extensions/markdown-clipboard';
import { EmbedPaste } from './extensions/embed-paste';
import { Extension, isNodeEmpty, type AnyExtension } from '@tiptap/core';
import type { Node as PMNode } from '@tiptap/pm/model';
import { Plugin, type EditorState } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { Component } from 'svelte';
import { svelteNodeView, type NodeViewProps } from './node-view.svelte';
import BaseEmbedView from './views/BaseEmbedView.svelte';
import EmbedView from './views/EmbedView.svelte';
import DiagramView from './views/DiagramView.svelte';
import MediaView from './views/MediaView.svelte';
import MentionView from './views/MentionView.svelte';
import AttachmentView from './views/AttachmentView.svelte';
import CodeBlockView from './views/CodeBlockView.svelte';
import CalloutView from './views/CalloutView.svelte';
import MathView from './views/MathView.svelte';
import StatusView from './views/StatusView.svelte';
import SubpagesView from './views/SubpagesView.svelte';
import TransclusionReferenceView from './views/TransclusionReferenceView.svelte';
import TransclusionSourceView from './views/TransclusionSourceView.svelte';

function withView<T extends { extend: (config: object) => T }>(
  extension: T,
  view: Component<NodeViewProps>,
  options: { inline?: boolean; content?: boolean; extra?: Record<string, unknown> } = {}
): T {
  return extension.extend({ addNodeView: () => svelteNodeView(view, options) });
}

function withoutNodeView<T extends { extend: (config: object) => T }>(extension: T): T {
  return extension.extend({ addNodeView: undefined });
}

const Image = withView(TiptapImage as never, MediaView as never, { extra: { kind: 'image' } });
const Video = withView(TiptapVideo as never, MediaView as never, { extra: { kind: 'video' } });
const Audio = withView(TiptapAudio as never, MediaView as never, { extra: { kind: 'audio' } });
const Pdf = withView(TiptapPdf as never, MediaView as never, { extra: { kind: 'pdf' } });
const DrawioNode = withView(Drawio as never, DiagramView as never, {
  extra: { kind: 'drawio' }
});
const ExcalidrawNode = withView(Excalidraw as never, DiagramView as never, {
  extra: { kind: 'excalidraw' }
});
const MentionNode = withView(Mention as never, MentionView as never, { inline: true });
const SubpagesNode = withView(Subpages as never, SubpagesView as never);
const StatusNode = withView(Status as never, StatusView as never, { inline: true });
const BaseEmbedNode = withView(BaseEmbed as never, BaseEmbedView as never);
const CalloutNode = withView(Callout as never, CalloutView as never, { content: true });
const AttachmentNode = withView(Attachment as never, AttachmentView as never);

const lowlight = createLowlight(common);

for (const [name, language] of [
  ['mermaid', plaintext],
  ['powershell', powershell],
  ['erlang', erlang],
  ['elixir', elixir],
  ['dockerfile', dockerfile],
  ['clojure', clojure],
  ['fortran', fortran],
  ['haskell', haskell],
  ['scala', scala]
] as const) {
  lowlight.register(name, language);
}

const CodeBlockNode = withView(
  CustomCodeBlock.configure({
    lowlight,
    enableTabIndentation: true,
    tabSize: 2,
    HTMLAttributes: { spellcheck: false }
  }) as never,
  CodeBlockView as never,
  { content: true, extra: { languages: () => lowlight.listLanguages() } }
);

const MathInlineNode = withView(MathInline as never, MathView as never, {
  inline: true,
  extra: { display: false }
});
const MathBlockNode = withView(MathBlock as never, MathView as never, {
  extra: { display: true }
});

const EmbedNode = withView(Embed as never, EmbedView as never);

const TransclusionSourceNode = withView(
  TransclusionSource as never,
  TransclusionSourceView as never,
  {
    content: true
  }
);
const TransclusionReferenceNode = withView(
  TransclusionReference as never,
  TransclusionReferenceView as never
);

export type Translate = (key: string, values?: Record<string, string | number>) => string;

function hintFor(translate: Translate, node: PMNode, parent: PMNode | null): string {
  if (node.type.name === 'heading') {
    return translate('Heading {{level}}', { level: node.attrs.level });
  }
  if (node.type.name === 'detailsSummary') return translate('Toggle title');
  if (node.type.name !== 'paragraph') return '';

  const inside = parent?.type.name ?? '';
  if (['column', 'tableCell', 'tableHeader', 'callout', 'blockquote'].includes(inside)) {
    return translate('Write...');
  }
  return translate('Write anything. Enter "/" for commands');
}

function emptyBlockHint(translate: Translate) {
  return Extension.create({
    name: 'placeholder',
    addProseMirrorPlugins() {
      const { editor } = this;
      const decorations = ({ doc, selection: { anchor } }: EditorState) => {
        if (!editor.isEditable) return null;
        const found: Decoration[] = [];
        const until = Math.min(anchor + 1, doc.content.size);
        doc.nodesBetween(Math.max(anchor - 1, 0), until, (node, pos, parent) => {
          if (!node.isTextblock || !isNodeEmpty(node)) return;
          const attrs = { class: 'is-empty', 'data-placeholder': hintFor(translate, node, parent) };
          found.push(Decoration.node(pos, pos + node.nodeSize, attrs));
        });
        return DecorationSet.create(doc, found);
      };
      return [new Plugin({ props: { decorations } })];
    }
  });
}

export function editorExtensions(translate: Translate = (key) => key): AnyExtension[] {
  return [
    StarterKit.configure({
      codeBlock: false,
      link: false,
      trailingNode: false,
      heading: false,
      undoRedo: false
    }),
    Heading,
    UniqueID.configure({ types: ['heading', 'paragraph', 'transclusionSource'] }),
    Comment,
    emptyBlockHint(translate),
    Selection,
    CharacterCount,
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    TaskList,
    TaskItem.configure({ nested: true }),
    Superscript,
    Subscript,
    Highlight.configure({ multicolor: true }),
    Typography,
    AutoJoiner,
    CleanStyles,
    MarkdownClipboard.configure({ transformPastedText: true }),
    EmbedPaste,
    TrailingNode,
    TextStyle,
    Color,
    LinkExtension.configure({ openOnClick: false }),
    Youtube,
    Image,
    Video,
    Audio,
    Pdf,
    CustomTable.configure({
      resizable: true,
      allowTableNodeSelection: true,
      cellMinWidth: 49,
      View: TableView
    }),
    TableCell,
    TableRow,
    TableHeader,
    DocumentDirection,
    TableDndExtension,
    TableHandleCommandsExtension,
    TableHeaderPin,
    TableReadonlySort,
    MathInlineNode,
    MathBlockNode,
    Details,
    DetailsSummary,
    DetailsContent,
    CalloutNode,
    AttachmentNode,
    CodeBlockNode,
    DrawioNode,
    ExcalidrawNode,
    EmbedNode,
    MentionNode,
    SubpagesNode,
    Columns,
    Column,
    StatusNode,
    Indent,
    PageBreak,
    TransclusionSourceNode,
    TransclusionReferenceNode,
    BaseEmbedNode,
    SearchAndReplace
  ] as AnyExtension[];
}
