import { Node, InputRule, mergeAttributes, findParentNode, type Command } from '@tiptap/core'
import { Fragment } from '@tiptap/pm/model'
import { Selection } from '@tiptap/pm/state'
import type { HtmlOptions } from '../core/attributes.js'

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    details: {
      setDetails: () => ReturnType
      unsetDetails: () => ReturnType
      toggleDetails: () => ReturnType
    }
  }
}
const enclosing = findParentNode((n) => n.type.name === 'details')
function fold(wrap: boolean): Command {
  return ({ tr, state, dispatch }) => {
    const { details, detailsContent, detailsSummary, paragraph } = state.schema.nodes
    if (!details || !detailsContent || !detailsSummary || !paragraph) return false
    const { $from, $to } = tr.selection
    if (wrap) {
      const range = $from.blockRange($to)
      if (!range || !range.parent.canReplaceWith(range.startIndex, range.endIndex, details))
        return false
      const slice = tr.doc.slice(range.start, range.end).content
      if (!detailsContent.validContent(slice)) return false
      if (dispatch) {
        const node = details.createChecked({ open: true }, [
          detailsSummary.create(),
          detailsContent.createChecked(null, slice),
        ])
        tr.replaceWith(range.start, range.end, node).setSelection(
          Selection.near(tr.doc.resolve(range.start + 2)),
        )
      }
    } else {
      const current = enclosing(tr.selection)
      if (!current) return false
      const { node, pos } = current
      const title = paragraph.create(null, node.child(0).content)
      const content = Fragment.from(title).append(node.child(1).content)
      const at = tr.doc.resolve(pos)
      if (!at.parent.canReplace(at.index(), at.index() + 1, content)) return false
      if (dispatch)
        tr.replaceWith(pos, pos + node.nodeSize, content).setSelection(
          Selection.near(tr.doc.resolve(pos + 1)),
        )
    }
    return true
  }
}
export const Details = Node.create<HtmlOptions>({
  name: 'details',
  group: 'block',
  content: 'detailsSummary detailsContent',
  isolating: true,
  defining: true,
  extendNodeSchema: (ext) => (ext.name === 'details' ? { allowGapCursor: false } : {}),
  addOptions: () => ({ HTMLAttributes: {} }),
  addAttributes: () => ({
    open: {
      default: false,
      parseHTML: (el) => el.hasAttribute('open'),
      renderHTML: (attrs) => (attrs.open ? { open: '' } : {}),
    },
  }),
  parseHTML: () => [{ tag: 'details' }],
  renderHTML({ HTMLAttributes }) {
    return ['details', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), 0]
  },
  addCommands() {
    return {
      setDetails: () => fold(true),
      unsetDetails: () => fold(false),
      toggleDetails: () => (props) => fold(!enclosing(props.tr.selection))(props),
    }
  },
  addInputRules() {
    return [
      new InputRule({
        find: /^:::details\s$/,
        handler: ({ chain, range }) => {
          chain().deleteRange(range).setDetails().run()
        },
      }),
    ]
  },
  addKeyboardShortcuts() {
    return { 'Mod-Alt-d': () => this.editor.commands.toggleDetails() }
  },
  addNodeView() {
    return ({ node, view, getPos, editor, HTMLAttributes }) => {
      const doc = view.dom.ownerDocument
      const dom = doc.createElement('div')
      const contentDOM = doc.createElement('div')
      const button = doc.createElement('button')
      for (const [k, v] of Object.entries(
        mergeAttributes(this.options.HTMLAttributes, HTMLAttributes),
      ))
        if (v != null) dom.setAttribute(k, String(v))
      dom.dataset.type = this.name
      contentDOM.dataset.type = 'detailsContainer'
      button.dataset.type = 'detailsButton'
      button.type = 'button'
      button.setAttribute('aria-label', 'Toggle details')
      dom.append(button, contentDOM)
      function show(value: boolean) {
        dom.toggleAttribute('open', value)
        button.setAttribute('aria-expanded', String(value))
      }
      show(!!node.attrs.open)
      button.onclick = () => {
        const next = !dom.hasAttribute('open')
        if (!editor.isEditable) {
          show(next)
          return
        }
        const pos = getPos()
        if (pos != null) view.dispatch(view.state.tr.setNodeAttribute(pos, 'open', next))
      }
      return {
        dom,
        contentDOM,
        stopEvent: (event) => event.target === button,
        ignoreMutation: (m) => m.type !== 'selection' && !contentDOM.contains(m.target),
        update: (next) => {
          if (next.type !== node.type) return false
          if (editor.isEditable || next.attrs.open !== node.attrs.open) show(!!next.attrs.open)
          node = next
          return true
        },
        destroy: () => {
          button.onclick = null
        },
      }
    }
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
    return [
      'summary',
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, { 'data-type': this.name }),
      0,
    ]
  },
  addKeyboardShortcuts() {
    return {
      Backspace: () => {
        const { $from, empty } = this.editor.state.selection
        return (
          empty &&
          $from.parent.type === this.type &&
          !$from.parentOffset &&
          this.editor.commands.unsetDetails()
        )
      },
      Enter: () =>
        this.editor.commands.command(({ tr, state }) => {
          const { $from } = tr.selection
          if ($from.parent.type !== this.type || $from.depth < 2) return false
          const pos = $from.node(-1).attrs.open ? $from.after() + 1 : $from.after(-1)
          const p = state.schema.nodes.paragraph?.createAndFill()
          const at = tr.doc.resolve(pos)
          if (!p || !at.parent.canReplaceWith(at.index(), at.index(), p.type)) return false
          tr.insert(pos, p)
            .setSelection(Selection.near(tr.doc.resolve(pos + 1)))
            .scrollIntoView()
          return true
        }),
    }
  },
})
export const DetailsContent = Node.create<HtmlOptions>({
  name: 'detailsContent',
  content: 'block*',
  defining: true,
  selectable: false,
  addOptions: () => ({ HTMLAttributes: {} }),
  parseHTML: () => [{ tag: 'div[data-type="detailsContent"]' }],
  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, { 'data-type': this.name }),
      0,
    ]
  },
  addKeyboardShortcuts() {
    return {
      Enter: () =>
        this.editor.commands.command(({ tr }) => {
          const { $from, empty } = tr.selection
          if (
            !empty ||
            $from.depth < 3 ||
            $from.node(-1).type !== this.type ||
            $from.parent.type.name !== 'paragraph' ||
            $from.parent.content.size ||
            $from.indexAfter(-1) !== $from.node(-1).childCount
          )
            return false
          const index = $from.indexAfter(-3)
          if (!$from.node(-3).canReplaceWith(index, index, $from.parent.type)) return false
          const after = $from.after(-2)
          tr.insert(after, $from.parent)
            .setSelection(Selection.near(tr.doc.resolve(after + 1)))
            .delete($from.before(), $from.after())
            .scrollIntoView()
          return true
        }),
    }
  },
})
