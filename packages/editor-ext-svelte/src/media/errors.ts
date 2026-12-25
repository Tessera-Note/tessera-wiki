import { mediaUrl } from '../core/url.js'
export type MediaErrorLabels = { missing: string; forbidden: string; failed: string }
let defaults: MediaErrorLabels = {
  missing: 'File not found.',
  forbidden: 'Access to this file is restricted.',
  failed: 'Unable to load this file.',
}
export function setMediaErrorLabels(labels: MediaErrorLabels) {
  defaults = { ...labels }
}
export function getMediaErrorLabels() {
  return { ...defaults }
}
export function mediaErrorMessage(code?: number, labels = defaults) {
  if (code === 404 || code === 410) return labels.missing
  if (code === 403 || code === 401) return labels.forbidden
  return labels.failed
}
export async function resolveMediaErrorStatus(
  src: string,
  signal?: AbortSignal,
): Promise<number | undefined> {
  try {
    const url = mediaUrl(src)
    if (!url || typeof fetch !== 'function') return
    const response = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      credentials: 'same-origin',
      signal,
    })
    void response.body?.cancel().catch(() => {})
    return response.status
  } catch {
    return
  }
}
const waiting = new WeakMap<HTMLElement, AbortController>()
export function clearMediaError(dom: HTMLElement, element: HTMLElement) {
  waiting.get(dom)?.abort()
  waiting.delete(dom)
  dom.querySelector(':scope > .media-error-notice')?.remove()
  element.classList.remove('media-failed', 'media-pulse')
  delete dom.dataset.mediaError
  dom.style.pointerEvents = ''
  dom.style.visibility = ''
}
export function handleMediaError(
  dom: HTMLElement,
  el: HTMLElement,
  src?: string | null,
  labels = defaults,
) {
  clearMediaError(dom, el)
  el.classList.add('media-failed')
  dom.dataset.mediaError = 'unknown'
  const info = dom.ownerDocument.createElement('div')
  info.setAttribute('role', 'status')
  info.className = 'media-error-notice'
  info.textContent = labels.failed
  dom.append(info)
  if (!src) return
  const controller = new AbortController()
  waiting.set(dom, controller)
  void resolveMediaErrorStatus(src, controller.signal).then((status) => {
    if (waiting.get(dom) !== controller) return
    waiting.delete(dom)
    if (status !== undefined) {
      dom.dataset.mediaError = String(status)
      info.textContent = mediaErrorMessage(status, labels)
    }
  })
}
