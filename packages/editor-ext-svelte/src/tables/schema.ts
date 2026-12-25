import {
  Table,
  TableCell as Cell,
  TableRow as Row,
  TableHeader as Header,
  TableView as BaseTableView,
  updateColumns as resize,
} from '@tiptap/extension-table'
import { cellAround } from '@tiptap/pm/tables'
import { TextSelection } from '@tiptap/pm/state'
import type { ViewMutationRecord } from '@tiptap/pm/view'
import type { Node as PMNode } from '@tiptap/pm/model'
import { background, fields } from '../core/attributes.js'

function colors() {
  return {
    backgroundColor: background('backgroundColor', 'data-background-color'),
    ...fields({ backgroundColorName: { decode: (v) => v.toLowerCase() } }),
  }
}
export const TableCell = Cell.extend({
  addAttributes() {
    return { ...this.parent?.(), ...colors() }
  },
})
export const TableHeader = Header.extend({
  addAttributes() {
    return { ...this.parent?.(), ...colors() }
  },
})
export const TableRow = Row.extend({ content: '(tableCell | tableHeader)*' })
export function updateColumns(
  node: PMNode,
  group: HTMLElement,
  table: HTMLTableElement,
  min: number,
  index?: number,
  value?: number,
) {
  resize(node, group as HTMLTableColElement, table, min, index, value)
}
export class TableView extends BaseTableView {
  override ignoreMutation(m: ViewMutationRecord) {
    if (
      m.type === 'childList' &&
      [...m.addedNodes, ...m.removedNodes].every(
        (n) => n instanceof Element && n.classList.contains('tableReadonlySortChevron'),
      )
    )
      return true
    if (
      m.type === 'attributes' &&
      m.target instanceof Element &&
      m.target.closest('.tableReadonlySortChevron')
    )
      return true
    return super.ignoreMutation(m)
  }
}
export const CustomTable = Table.extend({
  addOptions() {
    return { ...this.parent!(), renderWrapper: true, View: TableView }
  },
  addKeyboardShortcuts() {
    const nav = (forward: boolean) => () => {
      const { editor } = this
      if (!editor.isActive(this.name)) return false
      const item = ['taskItem', 'listItem'].find(
        (name) => editor.schema.nodes[name] && editor.isActive(name),
      )
      if (
        item &&
        (forward ? editor.commands.sinkListItem(item) : editor.commands.liftListItem(item))
      )
        return true
      if (!forward) return editor.commands.goToPreviousCell()
      return (
        editor.commands.goToNextCell() ||
        (editor.can().addRowAfter() && editor.chain().addRowAfter().goToNextCell().run())
      )
    }
    return {
      ...this.parent?.(),
      Tab: nav(true),
      'Shift-Tab': nav(false),
      'Mod-a': () =>
        this.editor.commands.command(({ tr }) => {
          const start = cellAround(tr.selection.$anchor)
          const cell = start?.nodeAfter
          if (!start || !cell?.textContent) return false
          tr.setSelection(
            TextSelection.between(
              tr.doc.resolve(start.pos + 1),
              tr.doc.resolve(start.pos + cell.nodeSize - 1),
            ),
          )
          return true
        }),
    }
  },
})
