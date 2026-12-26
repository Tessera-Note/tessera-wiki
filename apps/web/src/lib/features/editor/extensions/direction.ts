import { Extension } from '@tiptap/core';
import type { Node as PMNode } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { cellAround, columnResizingPluginKey, TableMap } from '@tiptap/pm/tables';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';
import type { Direction } from '$lib/i18n';
import { textDirection } from '$lib/i18n/direction';

type Plan = { own: Direction | null; marks: DecorationSet };

function planDirection(doc: PMNode): Plan {
  const blocks: { from: number; to: number; dir: Direction }[] = [];
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    const dir = node.type.spec.code ? null : textDirection(node.textContent);
    if (dir) blocks.push({ from: pos, to: pos + node.nodeSize, dir });
    return false;
  });

  const first = blocks[0]?.dir ?? null;
  const same = blocks.filter((one) => one.dir === first).length;
  const own = same * 2 >= blocks.length ? first : first === 'rtl' ? 'ltr' : 'rtl';
  const other = blocks.filter((one) => one.dir !== own);
  return {
    own,
    marks: DecorationSet.create(
      doc,
      other.map((one) => Decoration.node(one.from, one.to, { dir: one.dir }))
    )
  };
}

const EDGE = 5;

const cellOf = (event: MouseEvent) =>
  event.target instanceof Element ? event.target.closest<HTMLElement>('td, th') : null;

const mirrored = (element: Element) => getComputedStyle(element).direction === 'rtl';

function mirroredHandle(view: EditorView, cell: HTMLElement, x: number): number {
  const box = cell.getBoundingClientRect();
  const left = x - box.left <= EDGE;
  if (!left && box.right - x > EDGE) return -1;
  const $cell = cellAround(view.state.doc.resolve(view.posAtDOM(cell, 0)));
  if (!$cell) return -1;
  if (left) return $cell.pos;
  const map = TableMap.get($cell.node(-1));
  const start = $cell.start(-1);
  const index = map.map.indexOf($cell.pos - start);
  return index % map.width === 0 ? -1 : start + map.map[index - 1];
}

const mirroredColumns = () =>
  new Plugin({
    props: {
      handleDOMEvents: {
        mousemove: (view, event) => {
          const cell = cellOf(event);
          const state = columnResizingPluginKey.getState(view.state);
          if (!cell || !state || state.dragging || !view.editable || !mirrored(cell)) return false;
          const handle = mirroredHandle(view, cell, event.clientX);
          if (handle !== state.activeHandle) {
            view.dispatch(view.state.tr.setMeta(columnResizingPluginKey, { setHandle: handle }));
          }
          return true;
        },
        mousedown: (view, event) => {
          const cell = cellOf(event);
          const state = columnResizingPluginKey.getState(view.state);
          if (!cell || !state || state.activeHandle < 0 || !mirrored(cell)) return false;
          const from = event.clientX;
          const turn = (step: MouseEvent) => {
            const dragging = columnResizingPluginKey.getState(view.state)?.dragging;
            if (dragging) dragging.startX = 2 * step.clientX - from;
          };
          const stop = (step: MouseEvent) => {
            turn(step);
            window.removeEventListener('mousemove', turn, true);
            window.removeEventListener('mouseup', stop, true);
          };
          window.addEventListener('mousemove', turn, true);
          window.addEventListener('mouseup', stop, true);
          return false;
        }
      }
    }
  });

export const DocumentDirection = Extension.create({
  name: 'documentDirection',
  priority: 1000,

  addProseMirrorPlugins() {
    const key = new PluginKey<Plan>('documentDirection');
    return [
      new Plugin<Plan>({
        key,
        state: {
          init: (_config, state) => planDirection(state.doc),
          apply: (tr, plan) => (tr.docChanged ? planDirection(tr.doc) : plan)
        },
        props: {
          attributes: (state): Record<string, string> => {
            const own = key.getState(state)?.own;
            return own ? { dir: own } : {};
          },
          decorations: (state) => key.getState(state)?.marks
        }
      }),
      mirroredColumns()
    ];
  }
});
