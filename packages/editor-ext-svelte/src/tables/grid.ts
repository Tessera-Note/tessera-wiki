import { findParentNode, findParentNodeClosestToPos as closest, type Editor } from '@tiptap/core'
import type { Node as PMNode, ResolvedPos } from '@tiptap/pm/model'
import { EditorState, Selection, type Transaction } from '@tiptap/pm/state'
import {
  CellSelection,
  TableMap,
  moveTableRow,
  moveTableColumn,
  type Rect,
} from '@tiptap/pm/tables'
import type { EditorView } from '@tiptap/pm/view'

const isTable = (n: PMNode) => n.type.spec.tableRole === 'table'
export const findTable = findParentNode(isTable)
export function findParentNodeClosestToPos(p: ResolvedPos, predicate: (node: PMNode) => boolean) {
  return closest(p, predicate) ?? null
}
export const findCellClosestToPos = (p: ResolvedPos) =>
  findParentNodeClosestToPos(p, (n) => /cell/i.test(n.type.spec.tableRole ?? ''))
export const isCellSelection = (s: unknown): s is CellSelection => s instanceof CellSelection

type Axis = 'col' | 'row' | 'table'
function region(map: TableMap, axis: Axis, index: number): Rect | null {
  if (!Number.isInteger(index) || index < 0 || index >= (axis === 'row' ? map.height : map.width))
    return null
  const left = axis === 'col' ? index : 0,
    top = axis === 'row' ? index : 0
  return {
    left,
    top,
    right: axis === 'col' ? index + 1 : map.width,
    bottom: axis === 'row' ? index + 1 : map.height,
  }
}
function offsets(map: TableMap, area: Rect) {
  const result = new Set<number>()
  if (area.left < 0 || area.top < 0 || area.bottom > map.height || area.right > map.width)
    return result
  for (let y = area.top; y < area.bottom; y++) {
    for (let x = area.left; x < area.right; x++) result.add(map.map[y * map.width + x]!)
  }
  return result
}
export const isRectSelected = (area: Rect) => (selection: unknown) => {
  if (!isCellSelection(selection)) return false
  const { $anchorCell: a, $headCell: b } = selection
  const map = TableMap.get(a.node(-1))
  const start = a.start(-1)
  const selected = offsets(map, map.rectBetween(a.pos - start, b.pos - start))
  const requested = offsets(map, area)
  return !!requested.size && [...requested].every((n) => selected.has(n))
}
const covers = (axis: Axis, index: number) => (s: unknown) => {
  if (!isCellSelection(s)) return false
  const area = region(TableMap.get(s.$anchorCell.node(-1)), axis, index)
  return area ? isRectSelected(area)(s) : false
}
export const isTableSelected = covers('table', 0)
export const isColumnSelected = (n: number) => covers('col', n)
export const isRowSelected = (n: number) => covers('row', n)

function cells(axis: Axis, index: number | number[]) {
  return (s: Selection) => {
    const table = findTable(s)
    if (!table) return null
    const map = TableMap.get(table.node)
    const positions = new Set<number>()
    for (const i of [index].flat()) {
      const area = region(map, axis, i)
      if (area) for (const n of offsets(map, area)) positions.add(n)
    }
    return [...positions].map((n) => ({
      pos: table.start + n,
      start: table.start + n + 1,
      node: table.node.nodeAt(n)!,
    }))
  }
}
export const getCellsInColumn = (n: number | number[]) => cells('col', n)
export const getCellsInRow = (n: number | number[]) => cells('row', n)
export const getCellsInTable = cells('table', 0)

const select = (axis: Axis, index: number) => (tr: Transaction) => {
  const table = findTable(tr.selection)
  if (!table) return tr
  const map = TableMap.get(table.node)
  const rect = region(map, axis, index)
  if (!rect) return tr
  const at = (row: number, col: number) =>
    tr.doc.resolve(table.start + map.map[row * map.width + col]!)
  const a = at(rect.bottom - 1, rect.right - 1),
    b = at(rect.top, rect.left)
  const next =
    axis === 'table'
      ? new CellSelection(a, b)
      : axis === 'col'
        ? CellSelection.colSelection(a, b)
        : CellSelection.rowSelection(a, b)
  return tr.setSelection(next)
}
export const selectRow = (i: number) => select('row', i)
export const selectColumn = (i: number) => select('col', i)
export const selectTable = select('table', 0)
interface Grip {
  editor: Editor
  view: EditorView
  state: EditorState
  from: number
}
const grip =
  (axis: 'column' | 'row') =>
  ({ editor, view, state, from }: Grip) => {
    if (
      !editor.isActive('table') ||
      isTableSelected(state.selection) ||
      from < 0 ||
      from > state.doc.content.size
    )
      return false
    const el = view.nodeDOM(from) ?? view.domAtPos(from).node
    const parent = el instanceof Element ? el : el.parentElement
    return !!parent?.closest('td,th')?.querySelector('.grip-' + axis + '.selected')
  }
export const isColumnGripSelected = grip('column')
export const isRowGripSelected = grip('row')

export function transpose<T>(rows: readonly (readonly T[])[]): T[][] {
  const width = rows[0]?.length ?? 0
  if (!rows.every((r) => r.length === width)) throw new RangeError('Expected a rectangular matrix')
  return Array.from({ length: width }, (_, i) => rows.map((row) => row[i]!))
}
export function convertTableNodeToArrayOfRows(table: PMNode): (PMNode | null)[][] {
  const grid = TableMap.get(table)
  const seen = new Set<number>()
  return Array.from({ length: grid.height }, (_, row) =>
    grid.map.slice(row * grid.width, (row + 1) * grid.width).map((p) => {
      if (seen.has(p)) return null
      seen.add(p)
      return table.nodeAt(p)
    }),
  )
}
export function convertArrayOfRowsToTableNode(table: PMNode, rows: (PMNode | null)[][]) {
  const map = TableMap.get(table)
  if (rows.length !== map.height || rows.some((r) => r.length !== map.width))
    throw new RangeError('Table dimensions changed')
  const content = rows.map((row, y) => {
    const origin = table.child(y)
    const children = row.flatMap((cell, x) => {
      if (!cell) return []
      const type = table.nodeAt(map.map[y * map.width + x]!)!.type
      return [type.createChecked(cell.attrs, cell.content, cell.marks)]
    })
    return origin.type.createChecked(origin.attrs, children, origin.marks)
  })
  const result = table.type.createChecked(table.attrs, content, table.marks)
  const out = TableMap.get(result)
  if (out.width !== map.width || out.problems?.some((p) => p.type !== 'colwidth mismatch'))
    throw new RangeError('Invalid cell spans')
  return result
}
export interface MoveColumnParams {
  tr: Transaction
  pos: number
  select: boolean
  originIndex: number
  targetIndex: number
}
export type MoveRowParams = MoveColumnParams
function reorder(
  axis: 'row' | 'col',
  { tr, pos, select, originIndex: from, targetIndex: to }: MoveRowParams,
) {
  if (!Number.isInteger(pos) || pos < 0 || pos > tr.doc.content.size || from === to) return false
  const p = tr.doc.resolve(pos)
  const table =
    closest(p, isTable) ??
    (p.nodeAfter && isTable(p.nodeAfter) ? { node: p.nodeAfter, start: pos + 1, pos } : null)
  if (!table) return false
  const grid = TableMap.get(table.node)
  if (!region(grid, axis, from) || !region(grid, axis, to) || !grid.map.length) return false
  const cell = table.start + grid.map[0]!
  const state = EditorState.create({
    doc: tr.doc,
    selection: Selection.near(tr.doc.resolve(cell + 1)),
  })
  const action = (axis === 'row' ? moveTableRow : moveTableColumn)({ from, to, pos: cell, select })
  let applied = false
  action(state, (next) => {
    const reordered = next.doc.nodeAt(table.pos)
    if (!reordered || !isTable(reordered)) return
    const check = TableMap.get(reordered)
    if (
      check.width !== grid.width ||
      check.height !== grid.height ||
      check.problems?.some((p) => p.type !== 'colwidth mismatch')
    )
      return
    for (const step of next.steps) tr.step(step)
    if (select) tr.setSelection(Selection.fromJSON(tr.doc, next.selection.toJSON()))
    applied = true
  })
  return applied
}
export const moveColumn = (params: MoveColumnParams) => reorder('col', params)
export const moveRow = (params: MoveRowParams) => reorder('row', params)
