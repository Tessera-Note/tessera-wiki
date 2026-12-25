import { Node, mergeAttributes, findParentNode, type Command, type Attributes } from '@tiptap/core'
import { Plugin, NodeSelection, type EditorState, Selection } from '@tiptap/pm/state'
import type { Node as PMNode } from '@tiptap/pm/model'
import { fields, transient, type HtmlOptions } from '../core/attributes.js'
import { customView, viewDefaults, type ViewOptions } from '../core/view.js'

export const TRANSCLUSION_SOURCE_ALLOWED_NODE_TYPES = [
  'paragraph',
  'heading',
  'blockquote',
  'codeBlock',
  'horizontalRule',
  'bulletList',
  'orderedList',
  'taskList',
  'image',
  'video',
  'audio',
  'attachment',
  'callout',
  'details',
  'embed',
  'mathBlock',
  'table',
  'drawio',
  'excalidraw',
  'pdf',
  'subpages',
  'columns',
  'youtube',
] as const
export type TransclusionSourceAllowedNodeType =
  (typeof TRANSCLUSION_SOURCE_ALLOWED_NODE_TYPES)[number]
export const TRANSCLUSION_SOURCE_CONTENT_EXPRESSION =
  '(' + TRANSCLUSION_SOURCE_ALLOWED_NODE_TYPES.join(' | ') + ')+'
export type TransclusionSourceOptions = ViewOptions & { allowedTypes?: readonly string[] }
export type TransclusionReferenceOptions = ViewOptions
export type SubpagesOptions = ViewOptions
export type SubpagesAttributes = Record<string, unknown>
export interface TransclusionSourceAttributes {
  id?: string | null
}
export interface TransclusionReferenceAttributes {
  sourcePageId?: string | null
  transclusionId?: string | null
}
export type BaseEmbedOptions = HtmlOptions
export type PageBreakOptions = HtmlOptions
export type BaseEmbedAttributes = { pageId: string | null; pendingKey?: string | null }
declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    baseEmbed: { insertBaseEmbed: (attrs: BaseEmbedAttributes) => ReturnType }
    pageBreak: { setPageBreak: () => ReturnType }
    subpages: { insertSubpages: (attrs?: SubpagesAttributes) => ReturnType }
    transclusionSource: {
      insertTransclusionSource: (attrs?: TransclusionSourceAttributes) => ReturnType
      toggleTransclusionSource: () => ReturnType
      unsyncTransclusionSource: () => ReturnType
    }
    transclusionReference: {
      insertTransclusionReference: (attrs: TransclusionReferenceAttributes) => ReturnType
    }
  }
}
function standalone(name: string, tag = name, attributes: Attributes = {}) {
  return Node.create<ViewOptions>({
    name,
    group: 'block',
    atom: true,
    selectable: true,
    draggable: name === 'base' || name === 'subpages',
    isolating: name === 'subpages',
    addOptions: viewDefaults,
    addAttributes: () => attributes,
    parseHTML: () => [{ tag: 'div[data-type="' + tag + '"]' }],
    renderHTML({ HTMLAttributes }) {
      return [
        'div',
        mergeAttributes(
          this.options.HTMLAttributes,
          HTMLAttributes,
          { 'data-type': tag },
          name === 'pageBreak' ? { class: 'page-break' } : {},
        ),
      ]
    },
    addNodeView() {
      return customView(this.options)
    },
  })
}
function insert(type: string, attrs?: object): Command {
  return ({ commands }) => commands.insertContent({ type, attrs: attrs ?? {} })
}
export const Subpages = standalone('subpages').extend({
  addCommands() {
    return { insertSubpages: (attrs) => insert(this.name, attrs) }
  },
})
export const PageBreak = standalone('pageBreak').extend({
  addCommands() {
    return { setPageBreak: () => insert(this.name) }
  },
})
function selectedBase(state: EditorState) {
  return state.selection instanceof NodeSelection && state.selection.node.type.name === 'base'
}
export const BaseEmbed = standalone('base', 'base-embed', {
  ...fields({ pageId: {} }),
  pendingKey: transient,
}).extend({
  extendNodeSchema: (ext) => (ext.name === 'base' ? { disableDropCursor: true } : {}),
  addCommands() {
    return { insertBaseEmbed: (attrs) => insert(this.name, attrs) }
  },
  addKeyboardShortcuts() {
    const block = () => selectedBase(this.editor.state)
    return { Delete: block, Backspace: block }
  },
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          handleTextInput: (v) => selectedBase(v.state),
          handlePaste: (v) => selectedBase(v.state),
        },
      }),
    ]
  },
})
const source = findParentNode((n) => n.type.name === 'transclusionSource')
const syncNode = (n: PMNode) =>
  ['transclusionSource', 'transclusionReference'].includes(n.type.name)
function hasNestedSync(node: PMNode) {
  let nested = false
  node.descendants((child) => {
    if (syncNode(child)) nested = true
    return !nested
  })
  return nested
}
export const TransclusionReference = standalone(
  'transclusionReference',
  'transclusionReference',
  fields({ sourcePageId: {}, transclusionId: {} }),
).extend({
  addCommands() {
    return {
      insertTransclusionReference: (attrs) => (props) =>
        !source(props.tr.selection) && insert(this.name, attrs)(props),
    }
  },
})
const unwrap: Command = ({ tr, dispatch }) => {
  const group = source(tr.selection)
  if (!group) return false
  const { pos, node } = group
  if (dispatch) {
    const cursor = tr.selection.from - 1
    tr.replaceWith(pos, pos + node.nodeSize, node.content).setSelection(
      Selection.near(tr.doc.resolve(cursor)),
    )
  }
  return true
}
export const TransclusionSource = Node.create<TransclusionSourceOptions>({
  name: 'transclusionSource',
  group: 'block',
  defining: true,
  isolating: true,
  content() {
    return this.options.allowedTypes?.length
      ? '(' + this.options.allowedTypes.join(' | ') + ')+'
      : 'block+'
  },
  addOptions: viewDefaults,
  addAttributes: () => fields({ id: {} }),
  parseHTML: () => [{ tag: 'div[data-type="transclusionSource"]' }],
  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, { 'data-type': this.name }),
      0,
    ]
  },
  addNodeView() {
    return customView(this.options)
  },
  addCommands() {
    const allowed = new Set<string>(
      this.options.allowedTypes ?? TRANSCLUSION_SOURCE_ALLOWED_NODE_TYPES,
    )
    return {
      insertTransclusionSource:
        (attrs) =>
        ({ commands, tr }) => {
          if (source(tr.selection) || !allowed.has('paragraph')) return false
          return commands.insertContent({
            type: this.name,
            attrs,
            content: [{ type: 'paragraph' }],
          })
        },
      unsyncTransclusionSource: () => unwrap,
      toggleTransclusionSource: () => (props) => {
        const { tr, commands } = props
        if (source(tr.selection)) return unwrap(props)
        const range = tr.selection.$from.blockRange(tr.selection.$to)
        if (!range) return false
        const children = range.parent.children.slice(range.startIndex, range.endIndex)
        return (
          children.every((n) => allowed.has(n.type.name) && !syncNode(n) && !hasNestedSync(n)) &&
          commands.wrapIn(this.name)
        )
      },
    }
  },
  addProseMirrorPlugins() {
    const allowed = new Set<string>(
      this.options.allowedTypes ?? TRANSCLUSION_SOURCE_ALLOWED_NODE_TYPES,
    )
    const cache = new WeakMap<PMNode, boolean>()
    const valid = (n: PMNode): boolean => {
      const known = cache.get(n)
      if (known !== undefined) return known
      const ok =
        n.type === this.type
          ? n.children.every((child) => allowed.has(child.type.name)) && !hasNestedSync(n)
          : n.children.every(valid)
      cache.set(n, ok)
      return ok
    }
    return [new Plugin({ filterTransaction: (tr) => !tr.docChanged || valid(tr.doc) })]
  },
})
