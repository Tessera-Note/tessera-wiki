import { Extension, type Editor, type Command } from '@tiptap/core'
import type { Node as PMNode, ResolvedPos } from '@tiptap/pm/model'
import { Plugin, PluginKey, Selection, type PluginSpec } from '@tiptap/pm/state'
import { TableMap, cellAround, columnResizingPluginKey } from '@tiptap/pm/tables'
import { moveColumn, moveRow } from './grid.js'

type Axis = 'row' | 'col'
interface CellLocation {
  rowIndex: number
  colIndex: number
  cellPos: number
  rowFirstCellPos: number
  colFirstCellPos: number
}
export interface TableHandleState {
  hoveringCell: CellLocation | null
  tableNode: PMNode | null
  tablePos: number | null
  dragging: { orientation: Axis; index: number } | null
  frozen: boolean
}
export const TableDndKey = new PluginKey<TableHandleState>('table-handles')
export interface TableHandlePluginSpec extends PluginSpec<TableHandleState> {
  editor: Editor
  startDragFromHandle: (orientation: Axis, clientX: number, clientY: number) => boolean
  updateDragPosition: (clientX: number, clientY: number) => void
  commitDrop: () => void
  endDrag: () => void
  destroy: () => void
}
export function getTableHandlePluginSpec(editor: Editor): TableHandlePluginSpec | null {
  const plugin = TableDndKey.get(editor.state)
  return plugin ? (plugin.spec as TableHandlePluginSpec) : null
}
function location(cell?: ResolvedPos | null) {
  if (!cell) return { hoveringCell: null, tableNode: null, tablePos: null }
  const tableNode = cell.node(-1)
  const start = cell.start(-1)
  const map = TableMap.get(tableNode)
  const { left, top } = map.findCell(cell.pos - start)
  return {
    tableNode,
    tablePos: start - 1,
    hoveringCell: {
      rowIndex: top,
      colIndex: left,
      cellPos: cell.pos,
      rowFirstCellPos: start + map.map[top * map.width]!,
      colFirstCellPos: start + map.map[left]!,
    },
  }
}
const empty = (): TableHandleState => ({ ...location(), dragging: null, frozen: false })

function controller(editor: Editor): TableHandlePluginSpec {
  let session:
    | {
        table: HTMLTableElement
        node: PMNode
        pos: number
        axis: Axis
        origin: number
        target: number
        preview: HTMLElement
        line: HTMLElement
      }
    | undefined
  function patch(changes: Partial<TableHandleState>) {
    if (!editor.isDestroyed)
      editor.view.dispatch(
        editor.state.tr.setMeta(TableDndKey, changes).setMeta('addToHistory', false),
      )
  }
  function destroy() {
    session?.line.remove()
    session?.preview.remove()
    session = undefined
  }
  function endDrag() {
    destroy()
    if (TableDndKey.getState(editor.state)?.dragging) patch({ dragging: null })
  }
  function updateDragPosition(x: number, y: number) {
    if (!session) return
    const { table, preview, line, axis, origin } = session
    const vertical = axis === 'row'
    const elements: Element[] = vertical
      ? Array.from(table.rows)
      : Array.from(table.querySelectorAll(':scope > colgroup > col'))
    if (!elements.length && table.rows[0]) elements.push(...table.rows[0].cells)
    const point = vertical ? y : x
    const rects = elements.map((el) => el.getBoundingClientRect())
    const index = rects.findIndex((r) => point < (vertical ? r.bottom : r.right))
    const next = index < 0 ? rects.length - 1 : index
    const box = rects[next]
    if (!box) return
    session.target = next
    const bounds = table.getBoundingClientRect()
    preview.style.transform = 'translate(' + (x + 10) + 'px,' + (y + 8) + 'px)'
    line.hidden = next === origin
    Object.assign(line.style, {
      top: (vertical ? (next < origin ? box.top : box.bottom) : bounds.top) + 'px',
      left: (vertical ? bounds.left : next < origin ? box.left : box.right) + 'px',
      height: vertical ? '2px' : bounds.height + 'px',
      width: vertical ? bounds.width + 'px' : '2px',
    })
  }
  function startDragFromHandle(axis: Axis, x: number, y: number) {
    const state = TableDndKey.getState(editor.state)
    if (!editor.isEditable || !state?.hoveringCell || !state.tableNode || state.tablePos == null)
      return false
    const cell = editor.view.nodeDOM(state.hoveringCell.cellPos)
    const table = cell instanceof Element ? cell.closest('table') : null
    if (!table) return false
    destroy()
    const doc = table.ownerDocument
    const origin = axis === 'col' ? state.hoveringCell.colIndex : state.hoveringCell.rowIndex
    const preview = doc.createElement('div'),
      line = doc.createElement('div')
    preview.className = 'table-dnd-preview'
    line.className = 'table-dnd-drop-indicator'
    line.dataset.dragging = 'true'
    for (const el of [preview, line]) {
      el.setAttribute('aria-hidden', 'true')
      Object.assign(el.style, {
        position: 'fixed',
        top: '0',
        left: '0',
        pointerEvents: 'none',
        zIndex: '10000',
      })
    }
    const map = TableMap.get(state.tableNode)
    const keys =
      axis === 'col'
        ? map.map.filter((_, i) => i % map.width === origin)
        : map.map.slice(origin * map.width, (origin + 1) * map.width)
    preview.style.display = 'flex'
    preview.style.flexDirection = axis === 'col' ? 'column' : 'row'
    for (const p of new Set(keys)) {
      const item = preview.appendChild(doc.createElement('span'))
      item.textContent = state.tableNode.nodeAt(p)?.textContent.slice(0, 80) ?? ''
    }
    doc.body.append(preview, line)
    session = {
      table,
      node: state.tableNode,
      pos: state.tablePos,
      axis,
      origin,
      target: origin,
      preview,
      line,
    }
    const tr = editor.state.tr
    tr.setSelection(Selection.near(tr.doc.resolve(state.hoveringCell.cellPos + 1)))
    editor.view.dispatch(
      tr
        .setMeta(TableDndKey, { dragging: { orientation: axis, index: origin } })
        .setMeta('addToHistory', false),
    )
    updateDragPosition(x, y)
    return true
  }
  function commitDrop() {
    if (!session || !editor.isEditable) return
    const { node, pos, axis, origin, target } = session
    const tr = editor.state.tr
    if (pos >= tr.doc.content.size || tr.doc.nodeAt(pos) !== node || origin === target) return
    const move = axis === 'row' ? moveRow : moveColumn
    if (move({ tr, pos, originIndex: origin, targetIndex: target, select: true }))
      editor.view.dispatch(tr)
  }
  return {
    key: TableDndKey,
    editor,
    startDragFromHandle,
    updateDragPosition,
    commitDrop,
    endDrag,
    destroy,
    state: {
      init: empty,
      apply: (tr, previous) => {
        const update = tr.getMeta(TableDndKey) as Partial<TableHandleState> | undefined
        if (!tr.docChanged && !tr.selectionSet && !update) return previous
        const refresh =
          tr.docChanged ||
          (tr.selectionSet && !previous.frozen && !previous.dragging && !update?.dragging)
        const data = refresh ? location(cellAround(tr.selection.$head)) : {}
        return { ...previous, ...data, ...update }
      },
    },
    props: {
      handleDOMEvents: {
        pointerdown: (view) => {
          if (TableDndKey.getState(view.state)?.frozen) patch({ frozen: false })
          return false
        },
        pointermove: (view, event) => {
          const state = TableDndKey.getState(view.state)
          if (
            state?.dragging ||
            state?.frozen ||
            columnResizingPluginKey.getState(view.state)?.dragging
          )
            return false
          const el = event.target instanceof Element ? event.target.closest('th,td') : null
          const cell = !editor.isEditable
            ? null
            : el && view.dom.contains(el)
              ? cellAround(view.state.doc.resolve(view.posAtDOM(el, 0)))
              : cellAround(view.state.selection.$head)
          if (state?.hoveringCell?.cellPos !== cell?.pos) patch(location(cell))
          return false
        },
      },
    },
    view: () => ({ destroy }),
  }
}
export const TableDndExtension = Extension.create({
  name: 'table-drag-and-drop',
  addProseMirrorPlugins() {
    return [new Plugin(controller(this.editor))]
  },
})
declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    tableHandleCommands: { freezeHandles: () => ReturnType; unfreezeHandles: () => ReturnType }
  }
}
const freeze =
  (frozen: boolean): Command =>
  ({ tr, dispatch }) => {
    if (dispatch)
      tr.setMeta(TableDndKey, {
        ...(frozen ? {} : location(cellAround(tr.selection.$head))),
        frozen,
      }).setMeta('addToHistory', false)
    return true
  }
export const TableHandleCommandsExtension = Extension.create({
  name: 'table-handle-commands',
  addCommands: () => ({ freezeHandles: () => freeze(true), unfreezeHandles: () => freeze(false) }),
})
