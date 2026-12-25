import {
  Node,
  findParentNode,
  type Command,
  mergeAttributes,
  wrappingInputRule,
} from '@tiptap/core'
import { Selection, TextSelection } from '@tiptap/pm/state'
import { fields } from '../core/attributes.js'
import { customView, viewDefaults, type ViewOptions } from '../core/view.js'

import { getValidCalloutType, type CalloutType } from '../core/callout-type.js'
export { getValidCalloutType, type CalloutType } from '../core/callout-type.js'
export interface CalloutAttributes {
  type: CalloutType
  icon?: string | null
}
export type CalloutOptions = ViewOptions
declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    callout: {
      setCallout: (attrs?: CalloutAttributes) => ReturnType
      toggleCallout: (attrs?: CalloutAttributes) => ReturnType
      unsetCallout: () => ReturnType
      updateCalloutType: (value: CalloutType) => ReturnType
      updateCalloutIcon: (icon: string) => ReturnType
    }
  }
}

const locate = findParentNode((n) => n.type.name === 'callout')
const unwrap: Command = ({ tr, dispatch }) => {
  const current = locate(tr.selection)
  if (!current) return false
  const { node, pos } = current
  const at = tr.doc.resolve(pos)
  if (!at.parent.canReplace(at.index(), at.index() + 1, node.content)) return false
  if (dispatch) {
    const selection = tr.selection
    tr.replaceWith(pos, pos + node.nodeSize, node.content)
    if (selection instanceof TextSelection && selection.to < pos + node.nodeSize) {
      tr.setSelection(
        TextSelection.between(
          tr.doc.resolve(selection.anchor - 1),
          tr.doc.resolve(selection.head - 1),
        ),
      )
    }
  }
  return true
}
export const Callout = Node.create<CalloutOptions>({
  name: 'callout',
  group: 'block',
  content: 'block+',
  isolating: true,
  defining: true,
  addOptions: viewDefaults,
  addAttributes: () =>
    fields({
      type: { name: 'data-callout-type', initial: 'info', decode: getValidCalloutType },
      icon: 'data-callout-icon',
    }),
  parseHTML: () => [{ tag: 'div[data-type="callout"]' }],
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
    const name = this.name
    return {
      setCallout:
        (attrs) =>
        ({ commands, tr }) =>
          locate(tr.selection)
            ? commands.updateAttributes(name, attrs ?? {})
            : commands.wrapIn(name, attrs),
      toggleCallout: (attrs) => (props) =>
        locate(props.tr.selection) ? unwrap(props) : props.commands.wrapIn(name, attrs),
      unsetCallout: () => unwrap,
      updateCalloutType:
        (value) =>
        ({ commands }) =>
          commands.updateAttributes(name, { type: getValidCalloutType(value) }),
      updateCalloutIcon:
        (icon) =>
        ({ commands }) =>
          commands.updateAttributes(name, { icon: icon || null }),
    }
  },
  addInputRules() {
    return [
      wrappingInputRule({
        type: this.type,
        find: /^:::(?!details\s)([a-z]*)\s$/i,
        getAttributes: (m) => ({ type: getValidCalloutType(m[1]) }),
        joinPredicate: () => false,
      }),
    ]
  },
  addKeyboardShortcuts() {
    return {
      Enter: () =>
        this.editor.commands.command(({ tr, dispatch }) => {
          const { $from, empty } = tr.selection
          if (
            !empty ||
            $from.depth < 2 ||
            $from.parent.content.size ||
            $from.node(-1).type !== this.type ||
            $from.indexAfter(-1) !== $from.node(-1).childCount
          )
            return false
          const p = tr.doc.type.schema.nodes.paragraph?.createAndFill()
          const i = $from.indexAfter(-2)
          if (!p || !$from.node(-2).canReplaceWith(i, i, p.type)) return false
          if (dispatch) {
            const end = $from.after(-1)
            tr.insert(end, p).setSelection(Selection.near(tr.doc.resolve(end + 1)))
            if ($from.index(-1) > 0) tr.delete($from.before(), $from.after())
          }
          return true
        }),
      Backspace: () =>
        this.editor.commands.command(({ tr, dispatch }) => {
          const { $from, empty } = tr.selection
          if (!empty || $from.parentOffset || !$from.depth) return false
          const wrap = $from.node(-1)
          if (wrap.type === this.type && wrap.childCount === 1 && !$from.parent.content.size) {
            if (dispatch) tr.delete($from.before(-1), $from.after(-1))
            return true
          }
          if ($from.depth !== 1 || !$from.parent.isTextblock) return false
          const prev = tr.doc.resolve($from.before()).nodeBefore
          const last = prev?.lastChild
          if (
            prev?.type !== this.type ||
            !last?.isTextblock ||
            !last.canReplace(last.childCount, last.childCount, $from.parent.content)
          )
            return false
          if (dispatch) {
            const target = $from.before() - 2
            tr.delete($from.before(), $from.after()).insert(target, $from.parent.content)
            tr.setSelection(Selection.near(tr.doc.resolve(target)))
          }
          return true
        }),
    }
  },
})
