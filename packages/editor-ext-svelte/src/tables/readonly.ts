import { Extension } from '@tiptap/core'
import { Plugin } from '@tiptap/pm/state'
import type { Node as PMNode } from '@tiptap/pm/model'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

export type TableSortLabels = { ascending: string; descending: string; clear: string }
let labels: TableSortLabels = {
  ascending: 'Sort ascending',
  descending: 'Sort descending',
  clear: 'Clear sort',
}
export function getTableSortLabels() {
  return { ...labels }
}
export function setTableSortLabels(value: TableSortLabels) {
  labels = { ...value }
}
type Sort = { index: number; direction: 'asc' | 'desc' }
const compare = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })
function describe(table: HTMLTableElement, sort: Sort | undefined, words: TableSortLabels) {
  for (const header of table.rows[0]?.cells ?? []) {
    const button = header.querySelector<HTMLElement>('.tableReadonlySortChevron')
    if (!button) continue
    const value = sort?.index === header.cellIndex ? sort.direction : null
    const title =
      value === 'asc' ? words.descending : value === 'desc' ? words.clear : words.ascending
    if (value) button.dataset.sort = value
    else delete button.dataset.sort
    button.title = title
    button.dataset.tooltip = title
    button.setAttribute('aria-label', title)
    header.setAttribute(
      'aria-sort',
      value === 'asc' ? 'ascending' : value === 'desc' ? 'descending' : 'none',
    )
  }
}
function apply(table: HTMLTableElement, state: Sort | undefined, words: TableSortLabels) {
  describe(table, state, words)
  const rows = Array.from(table.rows).slice(1)
  if (!state) {
    for (const row of rows) row.style.removeProperty('translate')
    return
  }
  let y = 0
  const entries = rows.map((row) => {
    const { height } = row.getBoundingClientRect()
    const top = y
    y += height
    return { row, text: row.cells[state.index]?.textContent?.trim() ?? '', height, top }
  })
  y = 0
  entries.sort((a, b) => {
    if (!a.text || !b.text) return Number(!a.text) - Number(!b.text)
    return compare.compare(a.text, b.text) * (state.direction === 'asc' ? 1 : -1)
  })
  for (const entry of entries) {
    entry.row.style.translate = '0 ' + (y - entry.top) + 'px'
    y += entry.height
  }
}
function sortable(n: PMNode) {
  return (
    n.type.spec.tableRole === 'table' &&
    n.childCount > 1 &&
    n.children.every((r) => r.children.every((c) => c.attrs.rowspan === 1 && c.attrs.colspan === 1))
  )
}
export const TableReadonlySort = Extension.create<{ labels?: TableSortLabels }>({
  name: 'tableReadonlySort',
  addProseMirrorPlugins() {
    const entries = new Map<HTMLTableElement, Sort>()
    const words = () => this.options.labels ?? labels
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            for (const [table, state] of entries) apply(table, state, words())
          })
    const reset = () => {
      observer?.disconnect()
      for (const table of entries.keys()) apply(table, undefined, words())
      entries.clear()
    }
    const button = (doc: Document) => {
      const el = doc.createElement('button')
      el.type = 'button'
      el.className = 'tableReadonlySortChevron'
      el.title = words().ascending
      el.dataset.tooltip = el.title
      el.setAttribute('aria-label', el.title)
      el.onclick = (e) => {
        e.stopPropagation()
        const table = el.closest('table')
        const header = el.closest('th')
        if (!table || !header || this.editor.isEditable) return
        const index = (header as HTMLTableCellElement).cellIndex
        const old = entries.get(table)
        const direction = old?.index !== index ? 'asc' : old.direction === 'asc' ? 'desc' : null
        if (direction) {
          entries.set(table, { index, direction })
          observer?.observe(table)
        } else {
          entries.delete(table)
          observer?.unobserve(table)
        }
        apply(table, entries.get(table), words())
      }
      return el
    }
    return [
      new Plugin({
        props: {
          decorations: (state) => {
            if (this.editor.isEditable) return null
            const widgets: Decoration[] = []
            state.doc.descendants((n, pos) => {
              if (!sortable(n)) return
              n.firstChild!.forEach((cell, offset) => {
                if (cell.type.spec.tableRole === 'header_cell')
                  widgets.push(
                    Decoration.widget(
                      pos + 2 + offset + cell.nodeSize - 1,
                      (view) => button(view.dom.ownerDocument),
                      { key: 'sort-' + pos + '-' + offset, side: -1, stopEvent: () => true },
                    ),
                  )
              })
              return false
            })
            return DecorationSet.create(state.doc, widgets)
          },
        },
        view: () => ({
          destroy: reset,
          update: (view, old) => {
            if (view.editable || old.doc !== view.state.doc) reset()
          },
        }),
      }),
    ]
  },
})
