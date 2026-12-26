import { InputRule, Node, findParentNode, mergeAttributes, type Command } from '@tiptap/core'
import type { Node as PMNode } from '@tiptap/pm/model'
import { Selection } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'
import type { HtmlOptions } from '../core/attributes.js'
import { continueBelow, frame } from '../core/blocks.js'
import { blockLabels } from '../editing/labels.js'

const around = findParentNode((node) => node.type.name === 'details')

const fold: Command = ({ tr, dispatch }) => {
  const { details, detailsSummary, detailsContent } = tr.doc.type.schema.nodes
  const { $from, $to } = tr.selection
  const range = $from.blockRange($to)
  if (!details || !detailsSummary || !detailsContent || !range) return false

  const body = tr.doc.slice(range.start, range.end).content
  const { parent, startIndex, endIndex } = range
  if (!detailsContent.validContent(body) || !parent.canReplaceWith(startIndex, endIndex, details))
    return false
  if (dispatch) {
    const section = [detailsSummary.create(), detailsContent.create(null, body)]
    tr.replaceWith(range.start, range.end, details.create({ open: true }, section))
    tr.setSelection(Selection.near(tr.doc.resolve(range.start + 2)))
  }
  return true
}

const unfold: Command = ({ tr, dispatch }) => {
  const found = around(tr.selection)
  const { paragraph } = tr.doc.type.schema.nodes
  if (!found || !paragraph) return false

  const { node, pos } = found
  const [title, body] = node.children as [PMNode, PMNode]
  const lines = [paragraph.create(null, title.content), ...body.children]
  const place = tr.doc.resolve(pos)
  if (!place.parent.canReplaceWith(place.index(), place.index() + 1, paragraph)) return false
  if (dispatch) {
    tr.replaceWith(pos, pos + node.nodeSize, lines)
    tr.setSelection(Selection.near(tr.doc.resolve(pos + 1)))
  }
  return true
}

function section(view: EditorView, attributes: Record<string, unknown>) {
  const make = (tag: string, type: string) => {
    const element = view.dom.ownerDocument.createElement(tag)
    element.dataset.type = type
    return element
  }
  const dom = make('div', 'details')
  const button = make('button', 'detailsButton') as HTMLButtonElement
  const contentDOM = make('div', 'detailsContainer')
  for (const [name, value] of Object.entries(attributes))
    if (value != null) dom.setAttribute(name, String(value))
  button.type = 'button'
  button.setAttribute('aria-label', blockLabels.toggle)
  dom.append(button, contentDOM)
  return {
    dom,
    button,
    contentDOM,
    show(open: boolean) {
      dom.toggleAttribute('open', open)
      button.setAttribute('aria-expanded', String(open))
    },
  }
}

export const Details = Node.create<HtmlOptions>({
  name: 'details',
  group: 'block',
  content: 'detailsSummary detailsContent',
  defining: true,
  isolating: true,

  extendNodeSchema: ({ name }) => (name === 'details' ? { allowGapCursor: false } : {}),
  addOptions: () => ({ HTMLAttributes: {} }),
  addAttributes: () => ({
    open: {
      default: false,
      parseHTML: (element) => element.hasAttribute('open'),
      renderHTML: ({ open }) => (open ? { open: '' } : {}),
    },
  }),
  parseHTML: () => [{ tag: 'details' }],
  renderHTML({ HTMLAttributes }) {
    return ['details', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), 0]
  },

  addNodeView() {
    return ({ node, view, getPos, editor, HTMLAttributes }) => {
      const drawn = section(view, mergeAttributes(this.options.HTMLAttributes, HTMLAttributes))
      const { dom, button, contentDOM, show } = drawn
      let shown = node
      show(node.attrs.open)
      button.onclick = () => {
        const open = !dom.hasAttribute('open')
        const pos = getPos()
        if (!editor.isEditable) show(open)
        else if (pos !== undefined) view.dispatch(view.state.tr.setNodeAttribute(pos, 'open', open))
      }
      return {
        dom,
        contentDOM,
        stopEvent: ({ target }) => target === button,
        ignoreMutation: ({ type, target }) => type !== 'selection' && !contentDOM.contains(target),
        update(next) {
          if (next.type !== shown.type) return false
          if (editor.isEditable || next.attrs.open !== shown.attrs.open) show(next.attrs.open)
          shown = next
          return true
        },
      }
    }
  },

  addCommands() {
    return {
      setDetails: () => fold,
      unsetDetails: () => unfold,
      toggleDetails: () => (props) => (around(props.tr.selection) ? unfold : fold)(props),
    }
  },
  addInputRules() {
    return [
      new InputRule({
        find: /^:::details\s$/,
        handler: ({ chain, range }) => void chain().deleteRange(range).setDetails().run(),
      }),
    ]
  },
  addKeyboardShortcuts() {
    return { 'Mod-Alt-d': () => this.editor.commands.toggleDetails() }
  },
})

export const DetailsSummary = Node.create<HtmlOptions>({
  name: 'detailsSummary',
  content: 'inline*',
  defining: true,
  isolating: true,
  selectable: false,
  addOptions: () => ({ HTMLAttributes: {} }),
  parseHTML: () => [{ tag: 'summary' }],
  renderHTML({ HTMLAttributes }) {
    const own = { 'data-type': this.name }
    return ['summary', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, own), 0]
  },

  addKeyboardShortcuts() {
    return {
      Backspace: () => {
        const { $from, empty } = this.editor.state.selection
        const atStart = empty && $from.parent.type === this.type && $from.parentOffset === 0
        return atStart && this.editor.commands.unsetDetails()
      },

      Enter: () => {
        const { $from } = this.editor.state.selection
        if ($from.parent.type !== this.type) return false
        const line = this.editor.schema.nodes.paragraph?.createAndFill() ?? null
        const depth = $from.depth - 1
        if (!$from.node(depth).attrs.open) return continueBelow(this.editor, depth, line, false)
        return this.editor.commands.command(({ tr }) => {
          if (!line) return false
          const first = $from.after() + 1
          tr.insert(first, line)
          tr.setSelection(Selection.near(tr.doc.resolve(first + 1))).scrollIntoView()
          return true
        })
      },
    }
  },
})

export const DetailsContent = frame('detailsContent', {
  content: 'block*',
  defining: true,
  selectable: false,
}).extend({
  addKeyboardShortcuts() {
    return {
      Enter: () => {
        const { $from, empty } = this.editor.state.selection
        const line = $from.parent
        const body = $from.depth - 1
        if (!empty || body < 2 || $from.node(body).type !== this.type) return false
        if (line.type.name !== 'paragraph' || line.content.size) return false
        if ($from.indexAfter(body) !== $from.node(body).childCount) return false
        return continueBelow(this.editor, body - 1, line)
      },
    }
  },
})
