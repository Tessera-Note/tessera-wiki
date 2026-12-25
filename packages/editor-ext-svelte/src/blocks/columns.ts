import { Node, mergeAttributes, findParentNode, type Command } from '@tiptap/core'
import { Fragment, type Schema } from '@tiptap/pm/model'
import { Plugin, Selection } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { fields, positive, type HtmlOptions } from '../core/attributes.js'

export const columnLayouts = {
  two_equal: [1, 1],
  two_left_sidebar: [1, 2],
  two_right_sidebar: [2, 1],
  three_equal: [1, 1, 1],
  three_left_wide: [2, 1, 1],
  three_right_wide: [1, 1, 2],
  three_with_sidebars: [1, 2, 1],
  four_equal: [1, 1, 1, 1],
  five_equal: [1, 1, 1, 1, 1],
} as const
export type ColumnsLayout = keyof typeof columnLayouts
export type WidthMode = 'normal' | 'wide'
export type ColumnsOptions = HtmlOptions
export type ColumnOptions = HtmlOptions
export interface ColumnsAttributes {
  layout?: ColumnsLayout
  widthMode?: WidthMode
}
export interface ColumnAttributes {
  width?: number | null
}
declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    columns: {
      insertColumns: (attributes?: ColumnsAttributes) => ReturnType
      setColumnCount: (count: number) => ReturnType
      setColumnsLayout: (layout: ColumnsLayout) => ReturnType
      setColumnsWidthMode: (mode: WidthMode) => ReturnType
    }
    column: { setColumnWidth: (width: number | null) => ReturnType }
  }
}
const atGroup = findParentNode((n) => n.type.name === 'columns')
const atColumn = findParentNode((n) => n.type.name === 'column')
const equal: Record<number, ColumnsLayout> = {
  2: 'two_equal',
  3: 'three_equal',
  4: 'four_equal',
  5: 'five_equal',
}
function blank(schema: Schema) {
  return schema.nodes.column!.createChecked(null, schema.nodes.paragraph!.create())
}
function changeLayout(layout?: ColumnsLayout, onlyCount = false): Command {
  return ({ tr, dispatch }) => {
    const group = atGroup(tr.selection)
    if (!group || !layout || !Object.hasOwn(columnLayouts, layout)) return false
    const count = columnLayouts[layout].length
    const { node, pos } = group
    if (count === node.childCount && (onlyCount || layout === node.attrs.layout)) return false
    if (!dispatch) return true
    if (count === node.childCount) {
      tr.setNodeAttribute(pos, 'layout', layout)
      return true
    }
    const kept = node.children.slice(0, count)
    while (kept.length < count) kept.push(blank(node.type.schema))
    if (count < node.childCount) {
      const last = kept[count - 1]!
      const extra = node.children
        .slice(count)
        .flatMap((c) => c.children)
        .filter((n) => n.type.name !== 'paragraph' || n.content.size > 0)
      kept[count - 1] = last.copy(last.content.append(Fragment.fromArray(extra)))
    }
    tr.replaceWith(
      pos,
      pos + node.nodeSize,
      node.type.createChecked({ ...node.attrs, layout }, kept),
    )
    tr.setSelection(Selection.near(tr.doc.resolve(pos + 1)))
    return true
  }
}
export const Columns = Node.create<ColumnsOptions>({
  name: 'columns',
  group: 'block',
  content: 'column+',
  isolating: true,
  defining: true,
  addOptions: () => ({ HTMLAttributes: {} }),
  addAttributes: () =>
    fields({
      layout: {
        initial: 'two_equal',
        decode: (s) => (Object.hasOwn(columnLayouts, s) ? s : 'two_equal'),
      },
      widthMode: {
        initial: 'normal',
        decode: (s) => (s === 'wide' ? 'wide' : 'normal'),
        encode: (v) => (v === 'wide' ? v : null),
      },
    }),
  parseHTML: () => [{ tag: 'div[data-type="columns"]' }],
  renderHTML({ HTMLAttributes, node }) {
    const weights = columnLayouts[node.attrs.layout as ColumnsLayout] ?? columnLayouts.two_equal
    return [
      'div',
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        'data-type': this.name,
        style: '--column-layout: ' + weights.map((w) => w + 'fr').join(' '),
      }),
      0,
    ]
  },
  addCommands() {
    return {
      insertColumns:
        (attrs = {}) =>
        ({ tr, state, dispatch }) => {
          const layout = attrs.layout ?? 'two_equal'
          if (
            !Object.hasOwn(columnLayouts, layout) ||
            !state.schema.nodes.column ||
            !state.schema.nodes.paragraph
          )
            return false
          if (!dispatch) return true
          const group = this.type.createChecked(
            { ...attrs, layout },
            columnLayouts[layout].map(() => blank(state.schema)),
          )
          const before = tr.steps.length
          tr.replaceSelectionWith(group)
          if (before === tr.steps.length) return false
          tr.steps
            .at(-1)!
            .getMap()
            .forEach((_a, _b, start, end) => {
              let found = false
              tr.doc.nodesBetween(start, end, (n, p) => {
                if (!found && n.type === this.type) {
                  tr.setSelection(Selection.near(tr.doc.resolve(p + 1)))
                  found = true
                }
                return !found
              })
            })
          return true
        },
      setColumnCount: (n) => changeLayout(equal[n], true),
      setColumnsLayout: (layout) => changeLayout(layout),
      setColumnsWidthMode:
        (widthMode) =>
        ({ commands }) =>
          commands.updateAttributes(this.name, { widthMode }),
    }
  },
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          decorations: (state) => {
            const g = atGroup(state.selection)
            return g
              ? DecorationSet.create(state.doc, [
                  Decoration.node(g.pos, g.pos + g.node.nodeSize, { class: 'has-focus' }),
                ])
              : null
          },
        },
      }),
    ]
  },
})
export const Column = Node.create<ColumnOptions>({
  name: 'column',
  content: 'block+',
  isolating: true,
  defining: true,
  selectable: false,
  addOptions: () => ({ HTMLAttributes: {} }),
  addAttributes: () => fields({ width: { decode: positive } }),
  parseHTML: () => [{ tag: 'div[data-type="column"]' }],
  renderHTML({ HTMLAttributes }) {
    const w = HTMLAttributes['data-width']
    return [
      'div',
      mergeAttributes(
        this.options.HTMLAttributes,
        HTMLAttributes,
        { 'data-type': this.name },
        w ? { style: 'flex: ' + w } : {},
      ),
      0,
    ]
  },
  addCommands() {
    return {
      setColumnWidth:
        (width) =>
        ({ commands }) =>
          (width === null || (Number.isFinite(width) && width > 0)) &&
          commands.updateAttributes(this.name, { width }),
    }
  },
  addKeyboardShortcuts() {
    const step = (delta: number) => () =>
      this.editor.commands.command(({ tr }) => {
        const col = atColumn(tr.selection)
        if (!col || !atGroup(tr.selection)) return false
        const p = tr.selection.$from
        const d = col.depth - 1
        const i = p.index(d) + delta
        if (i < 0 || i >= p.node(d).childCount) return true
        tr.setSelection(Selection.near(tr.doc.resolve(p.posAtIndex(i, d) + 1)))
        return true
      })
    return { Tab: step(1), 'Shift-Tab': step(-1) }
  },
})
