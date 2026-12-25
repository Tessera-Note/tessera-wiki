import type {
  ResizableNodeDimensions as Size,
  ResizableNodeViewDirection as Edge,
  ResizableNodeViewOptions as Config,
} from '@tiptap/core'
import type { Decoration, DecorationSource, NodeView } from '@tiptap/pm/view'
import type { Node as PMNode } from '@tiptap/pm/model'

const corners: Edge[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right']
const clamp = (n: number, min: number, max = Infinity) => Math.max(min, Math.min(n, max))
const axes = (edge: Edge) => ({
  x: edge.includes('left') ? -1 : edge.includes('right') ? 1 : 0,
  y: edge.includes('top') ? -1 : edge.includes('bottom') ? 1 : 0,
})

export function constrainedSize(
  initial: Size,
  edge: Edge,
  dx: number,
  dy: number,
  min: Size,
  max: Partial<Size>,
  locked: boolean,
): Size {
  const { x, y } = axes(edge)
  const width = initial.width + dx * x,
    height = initial.height + dy * y
  if (locked && initial.width > 0 && initial.height > 0) {
    const w = width / initial.width,
      h = height / initial.height
    const factor = Math.abs(w - 1) >= Math.abs(h - 1) ? w : h
    const low = Math.max(min.width / initial.width, min.height / initial.height)
    const high = Math.min(
      (max.width ?? Infinity) / initial.width,
      (max.height ?? Infinity) / initial.height,
    )
    const scale = clamp(factor, low, high)
    return { width: Math.round(initial.width * scale), height: Math.round(initial.height * scale) }
  }
  return {
    width: Math.round(clamp(width, min.width, max.width)),
    height: Math.round(clamp(height, min.height, max.height)),
  }
}

export class ResizableNodeView implements NodeView {
  node: PMNode
  readonly editor
  readonly element
  readonly contentElement
  readonly container
  readonly wrapper
  readonly getPos
  readonly onCommit
  readonly onResize
  readonly onUpdate
  readonly directions
  readonly minSize
  readonly maxSize
  readonly preserveAspectRatio
  readonly classNames
  readonly createCustomHandle
  private handles: HTMLElement[] = []
  private cancel?: () => void
  constructor(config: Config) {
    const { options: opts = {} } = config
    this.editor = config.editor
    this.node = config.node
    this.element = config.element
    this.contentElement = config.contentElement
    this.getPos = config.getPos
    this.onResize = config.onResize
    this.onCommit = config.onCommit
    this.onUpdate = config.onUpdate
    this.createCustomHandle = opts.createCustomHandle
    this.directions = opts.directions ?? [...corners]
    this.preserveAspectRatio = opts.preserveAspectRatio ?? false
    this.minSize = { width: opts.min?.width ?? 8, height: opts.min?.height ?? 8 }
    this.maxSize = opts.max ?? {}
    this.classNames = { container: '', wrapper: '', handle: '', resizing: '', ...opts.className }
    this.container = this.createContainer()
    this.wrapper = this.createWrapper()
    this.container.append(this.wrapper)
    this.wrapper.append(this.element)
    for (const attr of ['width', 'height'] as const) {
      const n = config.node.attrs[attr]
      if (typeof n === 'number' && n > 0) this.element.style[attr] = n + 'px'
    }
    this.sync()
    this.editor.on('update', this.sync)
  }
  get dom() {
    return this.container
  }
  get contentDOM() {
    return this.contentElement ?? null
  }
  createContainer() {
    const box = this.element.ownerDocument.createElement(this.node.isInline ? 'span' : 'div')
    box.dataset.resizeContainer = ''
    box.dataset.node = this.node.type.name
    box.style.display = this.node.isInline ? 'inline-flex' : 'flex'
    box.className = this.classNames.container
    return box
  }
  createWrapper() {
    const box = this.element.ownerDocument.createElement(this.node.isInline ? 'span' : 'div')
    box.dataset.resizeWrapper = ''
    box.style.position = 'relative'
    box.className = this.classNames.wrapper
    return box
  }
  private sync = () => {
    if (!this.editor.isEditable) {
      this.cancel?.()
      this.handles.splice(0).forEach((el) => el.remove())
    } else if (!this.handles.length) {
      for (const edge of new Set(this.directions)) {
        const { x, y } = axes(edge)
        const handle =
          this.createCustomHandle?.(edge) ?? this.element.ownerDocument.createElement('span')
        handle.dataset.resizeHandle = edge
        handle.contentEditable = 'false'
        if (this.classNames.handle)
          handle.classList.add(...this.classNames.handle.split(/\s+/).filter(Boolean))
        Object.assign(handle.style, {
          position: 'absolute',
          touchAction: 'none',
          left: (x + 1) * 50 + '%',
          top: (y + 1) * 50 + '%',
          transform: 'translate(-50%,-50%)',
        })
        handle.addEventListener('pointerdown', (e) => this.begin(edge, e))
        this.handles.push(this.wrapper.appendChild(handle))
      }
    }
  }
  private begin(edge: Edge, event: PointerEvent) {
    if (!this.editor.isEditable || event.button !== 0 || this.cancel) return
    event.stopPropagation()
    event.preventDefault()
    const win = this.element.ownerDocument.defaultView!
    const pointer = event.pointerId
    const start = { width: this.element.offsetWidth, height: this.element.offsetHeight }
    const original = { width: this.element.style.width, height: this.element.style.height }
    const baseWidth = this.wrapper.style.width
    const cls = this.classNames.resizing.split(/\s+/).filter(Boolean)
    let last: Size | undefined
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return
      last = constrainedSize(
        start,
        edge,
        e.clientX - event.clientX,
        e.clientY - event.clientY,
        this.minSize,
        this.maxSize,
        this.preserveAspectRatio || e.shiftKey,
      )
      this.element.style.width = last.width + 'px'
      this.element.style.height = last.height + 'px'
      this.onResize?.(last.width, last.height)
    }
    const finish = (save: boolean) => {
      win.removeEventListener('pointermove', move, true)
      win.removeEventListener('pointerup', up, true)
      win.removeEventListener('pointercancel', cancelPointer, true)
      win.removeEventListener('keydown', key, true)
      win.removeEventListener('blur', cancel)
      this.cancel = undefined
      this.dom.classList.remove(...cls)
      this.dom.dataset.resizeState = 'false'
      if (save && last && this.editor.isEditable) {
        this.onCommit(last.width, last.height)
      } else {
        Object.assign(this.element.style, original)
        this.wrapper.style.width = baseWidth
      }
    }
    const up = (e: PointerEvent) => {
      if (e.pointerId === pointer) finish(true)
    }
    const cancel = () => finish(false)
    const cancelPointer = (e: PointerEvent) => {
      if (e.pointerId === pointer) cancel()
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel()
    }
    this.cancel = cancel
    this.dom.classList.add(...cls)
    this.dom.dataset.resizeState = 'true'
    win.addEventListener('pointermove', move, true)
    win.addEventListener('pointerup', up, true)
    win.addEventListener('pointercancel', cancelPointer, true)
    win.addEventListener('keydown', key, true)
    win.addEventListener('blur', cancel)
  }
  update(node: PMNode, outer: readonly Decoration[], inner: DecorationSource) {
    if (node.type !== this.node.type || this.onUpdate?.(node, outer, inner) === false) return false
    this.node = node
    return true
  }
  stopEvent(e: Event) {
    return e.target instanceof Element && !!e.target.closest('[data-resize-handle]')
  }
  destroy() {
    this.cancel?.()
    this.editor.off('update', this.sync)
    this.handles.splice(0).forEach((h) => h.remove())
    this.dom.remove()
  }
}
