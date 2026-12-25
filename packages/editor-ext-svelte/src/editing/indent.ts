import { Extension, type Command } from '@tiptap/core'
import { Plugin } from '@tiptap/pm/state'
import type { Node as PMNode } from '@tiptap/pm/model'
export interface IndentOptions {
  min: number
  max: number
  types: string[]
}
declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    indent: { indent: () => ReturnType; outdent: () => ReturnType }
  }
}
const skip = new Set(['listItem', 'taskItem', 'tableCell', 'tableHeader', 'codeBlock'])
function level(n: number, { min, max }: IndentOptions) {
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.trunc(n))) : min
}
function shift(by: number, opts: IndentOptions): Command {
  return ({ tr, dispatch }) => {
    const { from, to } = tr.selection
    let changed = false
    tr.doc.nodesBetween(from, to, (node, pos) => {
      if (skip.has(node.type.name)) return false
      if (!opts.types.includes(node.type.name)) return true
      const next = level(Number(node.attrs.indent) + by, opts)
      if (next !== node.attrs.indent) {
        changed = true
        if (dispatch) tr.setNodeAttribute(pos, 'indent', next)
      }
      return false
    })
    return changed
  }
}
export const Indent = Extension.create<IndentOptions>({
  name: 'indent',
  priority: 1000,
  addOptions: () => ({ types: ['paragraph', 'heading'], min: 0, max: 8 }),
  addGlobalAttributes() {
    const opts = this.options
    return [
      {
        types: opts.types,
        attributes: {
          indent: {
            default: opts.min,
            keepOnSplit: true,
            parseHTML: (el) => level(Number(el.dataset.indent), opts),
            renderHTML: (attrs) =>
              level(attrs.indent, opts) > opts.min
                ? { 'data-indent': level(attrs.indent, opts) }
                : {},
          },
        },
      },
    ]
  },
  addCommands() {
    return { indent: () => shift(1, this.options), outdent: () => shift(-1, this.options) }
  },
  addKeyboardShortcuts() {
    const allowed = () => !this.editor.isActive('column') && !this.editor.isActive('table')
    return {
      Tab: () => allowed() && this.editor.commands.indent(),
      'Shift-Tab': () => allowed() && this.editor.commands.outdent(),
      Backspace: () => {
        const { $from, empty } = this.editor.state.selection
        return (
          empty &&
          !$from.parentOffset &&
          $from.parent.attrs.indent > this.options.min &&
          this.editor.commands.outdent()
        )
      },
    }
  },
  addProseMirrorPlugins() {
    const { types, min } = this.options
    const clean = [new WeakSet<PMNode>(), new WeakSet<PMNode>()] as const
    return [
      new Plugin({
        appendTransaction: (changes, _, state) => {
          if (!changes.some((t) => t.docChanged)) return null
          const tr = state.tr
          function visit(n: PMNode, start: number, blocked: boolean) {
            const cache = clean[blocked ? 1 : 0]
            if (cache.has(n)) return
            const before = tr.steps.length
            n.forEach((child, offset) => {
              if (child.isInline) return
              const pos = start + offset
              const locked = blocked || skip.has(child.type.name)
              if (locked && types.includes(child.type.name) && child.attrs.indent !== min)
                tr.setNodeAttribute(pos, 'indent', min)
              if (!child.isTextblock) visit(child, pos + 1, locked)
            })
            if (before === tr.steps.length) cache.add(n)
          }
          visit(state.doc, 0, false)
          return tr.docChanged ? tr.setMeta('addToHistory', false) : null
        },
      }),
    ]
  },
})
