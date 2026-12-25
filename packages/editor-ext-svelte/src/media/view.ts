import { ResizableNodeView } from './resize.js'
import type { NodeViewRenderer, NodeViewRendererProps } from '@tiptap/core'
import type { Node as PMNode } from '@tiptap/pm/model'
import type { NodeView } from '@tiptap/pm/view'
import { dimension, positive } from '../core/attributes.js'
import { setAttributes } from '../core/helpers.js'
import { mediaUrl, normalizeFileUrl } from '../core/url.js'
import { customView } from '../core/view.js'
import { handleMediaError, clearMediaError } from './errors.js'
import type { MediaOptions } from './types.js'

function source(opts: MediaOptions, node: PMNode) {
  const raw = mediaUrl(node.attrs.src || '', false, node.type.name === 'image' && opts.allowBase64)
  if (!raw) return ''
  return mediaUrl((opts.resolveSrc ?? normalizeFileUrl)(raw), false, opts.allowBase64)
}
function displaySize(node: PMNode, element: HTMLElement, wrapper: HTMLElement) {
  const w = dimension(String(node.attrs.width))
  const h = positive(String(node.attrs.height))
  const pct = typeof w === 'string'
  wrapper.style.width = pct ? w : ''
  wrapper.style.maxWidth = '100%'
  element.style.width = pct ? '100%' : w ? w + 'px' : ''
  element.style.height = !pct && h ? h + 'px' : 'auto'
  element.style.aspectRatio = node.attrs.aspectRatio > 0 ? String(node.attrs.aspectRatio) : ''
}
function fallback(props: NodeViewRendererProps, opts: MediaOptions): NodeView {
  const { node, view, editor, getPos } = props
  const doc = view.dom.ownerDocument
  const video = node.type.name === 'video'
  const el = video ? doc.createElement('video') : doc.createElement('img')
  if (el.tagName === 'VIDEO') {
    const movie = el as HTMLVideoElement
    movie.controls = true
    movie.preload = 'metadata'
  }
  for (const [key, v] of Object.entries({ ...opts.HTMLAttributes, ...props.HTMLAttributes })) {
    if (v != null && !/^(src|width|height|on.*)$/i.test(key)) el.setAttribute(key, String(v))
  }
  el.style.maxWidth = '100%'
  el.style.display = 'block'
  const start = source(opts, node)
  const id = node.attrs.placeholder?.id
  const preview = video
    ? editor.storage.shared?.videoPreviews?.[id]
    : editor.storage.shared?.imagePreviews?.[id]
  const resize = opts.resize
  let dom: HTMLElement, wrapper: HTMLElement
  const paint = (next: PMNode) => {
    if (
      next.type !== node.type ||
      source(opts, next) !== start ||
      id !== next.attrs.placeholder?.id
    )
      return false
    displaySize(next, el, wrapper)
    dom.style.justifyContent =
      next.attrs.align === 'right'
        ? 'flex-end'
        : next.attrs.align === 'left'
          ? 'flex-start'
          : 'center'
    el.setAttribute(video ? 'aria-label' : 'alt', next.attrs.alt ?? next.attrs.title ?? '')
    return true
  }
  let result: NodeView
  if (start && resize && resize.enabled) {
    const sizing = new ResizableNodeView({
      editor,
      node,
      getPos,
      element: el,
      options: {
        min: { width: resize.minWidth ?? 8, height: resize.minHeight ?? 8 },
        max: { width: resize.maxWidth, height: resize.maxHeight },
        directions: resize.directions,
        preserveAspectRatio: resize.alwaysPreserveAspectRatio,
        className: resize.className,
        createCustomHandle: resize.createCustomHandle,
      },
      onUpdate: paint,
      onResize: () => {
        wrapper.style.width = ''
      },
      onCommit: (w, h) => {
        if (w > 0 && h > 0)
          setAttributes(editor, getPos, {
            width: Math.round(w),
            height: Math.round(h),
            aspectRatio: w / h,
          })
      },
    })
    dom = sizing.container
    wrapper = sizing.wrapper
    result = sizing
  } else {
    const tag = node.isInline ? 'span' : 'div'
    dom = doc.createElement(tag)
    dom.style.display = node.isInline ? 'inline-flex' : 'flex'
    dom.dataset.node = node.type.name
    wrapper = dom.appendChild(doc.createElement(tag))
    wrapper.append(el)
    result = { dom, update: paint }
  }
  paint(node)
  const loaded = () => clearMediaError(dom, el)
  const failed = () => handleMediaError(dom, el, start, opts.errorLabels)
  el.addEventListener(video ? 'loadedmetadata' : 'load', loaded)
  el.addEventListener('error', failed)
  if (start || preview) {
    el.classList.add('media-pulse')
    el.src = start || preview!
  } else if (id) {
    el.hidden = true
    wrapper.append(doc.createTextNode(node.attrs.placeholder.name))
  }
  const dispose = result.destroy?.bind(result)
  result.destroy = () => {
    el.removeEventListener(video ? 'loadedmetadata' : 'load', loaded)
    el.removeEventListener('error', failed)
    clearMediaError(dom, el)
    dispose?.()
  }
  return result
}
export function visualView(options: MediaOptions): NodeViewRenderer {
  const custom = customView(options)
  return (props) => {
    const useResize = options.resize && options.resize.enabled
    if (!custom || (useResize && source(options, props.node))) return fallback(props, options)
    const ui = custom(props)
    if (useResize) {
      const update = ui.update?.bind(ui)
      ui.update = (node, outer, inner) =>
        !source(options, node) && (update?.(node, outer, inner) ?? false)
    }
    return ui
  }
}
