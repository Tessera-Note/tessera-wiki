import { findParentNode, wrappingInputRule, type Command } from '@tiptap/core'
import { Selection } from '@tiptap/pm/state'
import { fields } from '../core/attributes.js'
import { continueBelow, frame } from '../core/blocks.js'
import { calloutType } from '../core/callout.js'

const around = findParentNode((node) => node.type.name === 'callout')

const unwrap: Command = ({ tr, dispatch }) => {
  const found = around(tr.selection)
  if (!found) return false
  const { node, depth, start } = found
  const range = tr.doc.resolve(start).blockRange(tr.doc.resolve(start + node.content.size))
  if (!range || !range.$from.node(depth - 1).canReplaceWith(0, 0, node.child(0).type)) return false
  if (dispatch) tr.lift(range, depth - 1)
  return true
}

export const Callout = frame('callout', {
  group: 'block',
  content: 'block+',
  isolating: true,
  defining: true,
  attributes: fields({
    type: { name: 'data-callout-type', initial: 'info', decode: calloutType },
    icon: 'data-callout-icon',
  }),
}).extend({
  addCommands() {
    const change = (attrs: object): Command => {
      return ({ commands }) => commands.updateAttributes(this.name, attrs)
    }
    return {
      toggleCallout: (attrs) => (props) =>
        around(props.tr.selection) ? unwrap(props) : props.commands.wrapIn(this.name, attrs),
      updateCalloutType: (type) => change({ type: calloutType(type) }),
      updateCalloutIcon: (icon) => change({ icon: icon || null }),
    }
  },

  addInputRules() {
    return [
      wrappingInputRule({
        type: this.type,
        find: /^:::(?!details\s)([a-z]*)\s$/i,
        getAttributes: ([, type]) => ({ type: calloutType(type) }),
        joinPredicate: () => false,
      }),
    ]
  },

  addKeyboardShortcuts() {
    return {
      Enter: () => {
        const { selection, schema } = this.editor.state
        const { $from, empty } = selection
        const depth = $from.depth - 1
        if (!empty || depth < 1 || $from.node(depth).type !== this.type) return false
        const last = $from.index(depth) === $from.node(depth).childCount - 1
        if ($from.parent.content.size || !last) return false
        const line = schema.nodes.paragraph?.createAndFill() ?? null
        return continueBelow(this.editor, depth, line, $from.index(depth) > 0)
      },

      Backspace: () =>
        this.editor.commands.command(({ tr, dispatch }) => {
          const { $from, empty } = tr.selection
          if (!empty || $from.parentOffset || !$from.depth) return false

          const inside = $from.node(-1)
          if (inside.type === this.type && inside.childCount === 1 && !$from.parent.content.size) {
            if (dispatch) tr.delete($from.before(-1), $from.after(-1))
            return true
          }

          const above = $from.depth === 1 ? tr.doc.resolve($from.before()).nodeBefore : null
          const line = above?.type === this.type ? above.lastChild : null
          const text = $from.parent.content
          if (!line?.isTextblock || !line.canReplace(line.childCount, line.childCount, text))
            return false
          if (dispatch) {
            const end = $from.before() - 2
            tr.delete($from.before(), $from.after()).insert(end, text)
            tr.setSelection(Selection.near(tr.doc.resolve(end)))
          }
          return true
        }),
    }
  },
})
