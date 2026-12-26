import { Selection } from '@tiptap/pm/state'
import { fields, positive } from '../core/attributes.js'
import { frame } from '../core/blocks.js'

const SHARES: Record<string, number[]> = {
  two_equal: [1, 1],
  two_left_sidebar: [1, 2],
  two_right_sidebar: [2, 1],
  three_equal: [1, 1, 1],
  three_left_wide: [2, 1, 1],
  three_right_wide: [1, 1, 2],
  three_with_sidebars: [1, 2, 1],
  four_equal: [1, 1, 1, 1],
  five_equal: [1, 1, 1, 1, 1],
}
const DEFAULT = 'two_equal'
const sharesOf = (layout: unknown) =>
  typeof layout === 'string' && Object.hasOwn(SHARES, layout) ? SHARES[layout] : undefined

export const Columns = frame('columns', {
  group: 'block',
  content: 'column+',
  isolating: true,
  defining: true,
  attributes: fields({
    layout: { initial: DEFAULT, decode: (name) => (sharesOf(name) ? name : DEFAULT) },
    widthMode: {
      initial: 'normal',
      decode: (mode) => (mode === 'wide' ? mode : 'normal'),
      encode: (mode) => (mode === 'wide' ? mode : null),
    },
  }),
  look: ({ attrs }) => ({
    style:
      '--column-layout: ' +
      sharesOf(attrs.layout)!
        .map((share) => `${share}fr`)
        .join(' '),
  }),
}).extend({
  addCommands() {
    return {
      insertColumns:
        ({ layout = DEFAULT } = {}) =>
        ({ tr, dispatch }) => {
          const shares = sharesOf(layout)
          const { column, paragraph } = tr.doc.type.schema.nodes
          if (!shares || !column || !paragraph) return false
          if (!dispatch) return true

          const blank = column.create(null, paragraph.create())
          const steps = tr.steps.length
          tr.replaceSelectionWith(
            this.type.create(
              { layout },
              shares.map(() => blank),
            ),
          )
          if (tr.steps.length === steps) return false

          let changed = Infinity
          tr.mapping.maps.at(-1)!.forEach((_from, _to, start) => {
            changed = Math.min(changed, start)
          })
          let placed = -1
          tr.doc.nodesBetween(changed, tr.doc.content.size, (node, pos) => {
            if (placed < 0 && node.type === this.type && pos >= changed) placed = pos
            return placed < 0
          })
          if (placed >= 0) tr.setSelection(Selection.near(tr.doc.resolve(placed + 1)))
          return true
        },
    }
  },
})

export const Column = frame('column', {
  content: 'block+',
  isolating: true,
  defining: true,
  selectable: false,
  attributes: fields({ width: { decode: positive } }),
  look: ({ attrs }) => {
    const width = positive(String(attrs.width))
    return width ? { style: `flex: ${width}` } : undefined
  },
}).extend({
  addKeyboardShortcuts() {
    const walk = (step: 1 | -1) => () =>
      this.editor.commands.command(({ tr }) => {
        const { $from } = tr.selection
        let depth = $from.depth
        while (depth && $from.node(depth).type !== this.type) depth--
        if (!depth) return false
        const row = $from.node(depth - 1)
        const next = $from.index(depth - 1) + step
        if (next >= 0 && next < row.childCount) {
          const start = $from.posAtIndex(next, depth - 1) + 1
          tr.setSelection(Selection.near(tr.doc.resolve(start)))
        }
        return true
      })
    return { Tab: walk(1), 'Shift-Tab': walk(-1) }
  },
})
