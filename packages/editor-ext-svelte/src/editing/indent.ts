import { Extension, type Command } from '@tiptap/core'
import type { Node as PMNode } from '@tiptap/pm/model'
import { Plugin } from '@tiptap/pm/state'

const DEEPEST = 8
const indented = (node: PMNode) => ['paragraph', 'heading'].includes(node.type.name)
const CLOSED = ['listItem', 'taskItem', 'tableCell', 'tableHeader', 'codeBlock']
const closed = (node: PMNode) => CLOSED.includes(node.type.name)

function level(value: unknown) {
  const steps = Math.trunc(Number(value))
  return steps > 0 ? Math.min(steps, DEEPEST) : 0
}

const shift =
  (by: 1 | -1): Command =>
  ({ tr, dispatch }) => {
    const { from, to } = tr.selection
    let moved = false
    tr.doc.nodesBetween(from, to, (node, pos) => {
      if (closed(node)) return false
      if (!indented(node)) return true
      const next = level(node.attrs.indent + by)
      if (next !== node.attrs.indent) {
        if (dispatch) tr.setNodeAttribute(pos, 'indent', next)
        moved = true
      }
      return false
    })
    return moved
  }

export const Indent = Extension.create({
  name: 'indent',
  priority: 1000,

  addGlobalAttributes: () => [
    {
      types: ['paragraph', 'heading'],
      attributes: {
        indent: {
          default: 0,
          keepOnSplit: true,
          parseHTML: ({ dataset }) => level(dataset.indent),
          renderHTML: ({ indent }) => (level(indent) ? { 'data-indent': level(indent) } : {}),
        },
      },
    },
  ],

  addCommands: () => ({ indent: () => shift(1), outdent: () => shift(-1) }),

  addKeyboardShortcuts() {
    const { editor } = this
    const free = () => !editor.isActive('table') && !editor.isActive('column')
    return {
      Tab: () => free() && editor.commands.indent(),
      'Shift-Tab': () => free() && editor.commands.outdent(),
      Backspace: () => {
        const { $from, empty } = editor.state.selection
        const atStart = empty && $from.parentOffset === 0 && $from.parent.attrs.indent > 0
        return atStart && editor.commands.outdent()
      },
    }
  },

  addProseMirrorPlugins() {
    const clean = { open: new WeakSet<PMNode>(), closed: new WeakSet<PMNode>() }
    return [
      new Plugin({
        appendTransaction(transactions, _, state) {
          if (!transactions.some(({ docChanged }) => docChanged)) return null
          const { tr } = state
          const walk = (parent: PMNode, start: number, inClosed: boolean) => {
            const seen = inClosed ? clean.closed : clean.open
            if (seen.has(parent) || parent.isTextblock) return
            const { length } = tr.steps
            parent.forEach((node, offset) => {
              const within = inClosed || closed(node)
              if (within && indented(node) && node.attrs.indent)
                tr.setNodeAttribute(start + offset, 'indent', 0)
              walk(node, start + offset + 1, within)
            })
            if (tr.steps.length === length) seen.add(parent)
          }
          walk(state.doc, 0, false)
          return tr.docChanged ? tr.setMeta('addToHistory', false) : null
        },
      }),
    ]
  },
})
