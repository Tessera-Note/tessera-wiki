import {
  getRenderedAttributes,
  type NodeViewRenderer,
  type NodeViewRendererProps,
} from '@tiptap/core'
import { mount, unmount, type Component } from 'svelte'
import { writable, readonly, type Readable } from 'svelte/store'
import type { HtmlOptions } from './attributes.js'

export type NodeSnapshot = Pick<
  NodeViewRendererProps,
  'node' | 'decorations' | 'innerDecorations' | 'HTMLAttributes'
> & {
  selected: boolean
  editable: boolean
}
export type SvelteNodeProps = Pick<
  NodeViewRendererProps,
  'editor' | 'getPos' | 'extension' | 'view'
> & {
  state: Readable<NodeSnapshot>
  contentDOM: HTMLElement | null
  content: (host: HTMLElement) => () => void
  updateAttributes: (attrs: Record<string, unknown>) => boolean
  deleteNode: () => boolean
}
export type ViewOptions = HtmlOptions & {
  view: Component<SvelteNodeProps> | null
  nodeView?: NodeViewRenderer
}
export const viewDefaults = (): ViewOptions => ({ view: null, HTMLAttributes: {} })
export function customView(options: ViewOptions): NodeViewRenderer | null {
  if (options.nodeView) return options.nodeView
  return options.view ? svelteNodeView(options.view) : null
}

export function svelteNodeView(component: Component<SvelteNodeProps>): NodeViewRenderer {
  return ({
    node,
    view,
    editor,
    getPos,
    extension,
    decorations,
    innerDecorations,
    HTMLAttributes,
  }) => {
    const document = view.dom.ownerDocument
    const tag = node.isInline ? 'span' : 'div'
    const dom = document.createElement(tag)
    dom.dataset.nodeViewWrapper = ''
    dom.dataset.type = node.type.name
    const target = dom.appendChild(document.createElement(tag))
    const contentDOM = node.isLeaf
      ? null
      : document.createElement(node.inlineContent ? 'span' : 'div')
    if (contentDOM) {
      contentDOM.dataset.nodeViewContent = ''
      dom.appendChild(contentDOM)
    } else dom.contentEditable = 'false'
    let alive = true
    const state = writable<NodeSnapshot>({
      node,
      decorations,
      innerDecorations,
      HTMLAttributes,
      editable: editor.isEditable,
      selected: false,
    })
    const select = (selected: boolean) => {
      dom.classList.toggle('ProseMirror-selectednode', selected)
      state.update((s) => ({ ...s, selected }))
    }
    const syncEditable = () =>
      state.update((s) =>
        s.editable === editor.isEditable ? s : { ...s, editable: editor.isEditable },
      )
    function change(attrs?: Record<string, unknown>) {
      if (!alive || editor.isDestroyed || !editor.isEditable) return false
      const pos = getPos()
      if (pos == null) return false
      const current = view.state.doc.nodeAt(pos)
      if (!current || current.type !== node.type) return false
      const tr = view.state.tr
      if (attrs) tr.setNodeMarkup(pos, current.type, { ...current.attrs, ...attrs }, current.marks)
      else tr.delete(pos, pos + current.nodeSize)
      view.dispatch(tr)
      return true
    }
    const props: SvelteNodeProps = {
      editor,
      view,
      extension,
      getPos,
      state: readonly(state),
      contentDOM,
      updateAttributes: change,
      deleteNode: () => change(),
      content(host) {
        if (contentDOM) host.appendChild(contentDOM)
        return () => {
          if (alive && contentDOM && host.contains(contentDOM)) dom.appendChild(contentDOM)
        }
      },
    }
    const app = mount(component, { target, props })
    editor.on('update', syncEditable)
    return {
      dom,
      contentDOM,
      update(next, outer, inner) {
        if (next.type !== node.type) return false
        state.update((s) => ({
          ...s,
          node: next,
          decorations: outer,
          innerDecorations: inner,
          HTMLAttributes: getRenderedAttributes(next, editor.extensionManager.attributes),
        }))
        return true
      },
      selectNode: () => select(true),
      deselectNode: () => select(false),
      stopEvent: (event) => {
        const target = event.target
        return (
          target instanceof Element &&
          !contentDOM?.contains(target) &&
          !!target.closest('button,input,select,textarea,a,[data-editor-control]')
        )
      },
      ignoreMutation: (m) =>
        !contentDOM || (m.type !== 'selection' && !contentDOM.contains(m.target)),
      destroy() {
        alive = false
        editor.off('update', syncEditable)
        void unmount(app, { outro: false })
      },
    }
  }
}
