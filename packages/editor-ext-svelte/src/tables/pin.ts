import { Extension } from '@tiptap/core'
import { Plugin } from '@tiptap/pm/state'

export const EDITOR_PIN_OFFSET_VAR = '--editor-pin-offset'
const anchors = '[data-page-header],[data-fixed-toolbar]'
export function computePinTop() {
  let top = 0
  if (typeof document !== 'undefined')
    for (const el of document.querySelectorAll(anchors)) {
      const box = el.getBoundingClientRect()
      if (box.height > 0) top = Math.max(top, box.bottom)
    }
  return top
}
function frame(task: () => void) {
  let ticket: number | undefined
  const schedule = () => {
    if (ticket !== undefined) return
    if (typeof requestAnimationFrame === 'undefined') {
      task()
      return
    }
    ticket = requestAnimationFrame(() => {
      ticket = undefined
      task()
    })
  }
  schedule.cancel = () => {
    if (ticket !== undefined) cancelAnimationFrame(ticket)
    ticket = undefined
  }
  return schedule
}
const publishLater = frame(() => pinOffsetWatcher.publish())
export const pinOffsetWatcher = {
  refs: 0,
  resizeObserver: null as ResizeObserver | null,
  lastValue: -1,
  publish() {
    if (typeof document === 'undefined') return
    const top = computePinTop()
    if (this.lastValue !== top) {
      document.documentElement.style.setProperty(EDITOR_PIN_OFFSET_VAR, top + 'px')
      this.lastValue = top
    }
  },
  acquire() {
    if (typeof window === 'undefined' || this.refs++ > 0) return
    this.publish()
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(publishLater)
      for (const el of document.querySelectorAll(anchors + ',body')) this.resizeObserver.observe(el)
    }
    window.addEventListener('resize', publishLater)
    window.addEventListener('scroll', publishLater, true)
  },
  release() {
    if (!this.refs || --this.refs) return
    publishLater.cancel()
    this.resizeObserver?.disconnect()
    this.resizeObserver = null
    window.removeEventListener('resize', publishLater)
    window.removeEventListener('scroll', publishLater, true)
    document.documentElement.style.removeProperty(EDITOR_PIN_OFFSET_VAR)
    this.lastValue = -1
  },
}
function clear(wrapper: HTMLElement) {
  wrapper.classList.remove('tableHeaderPinned', 'tableWrapperNoOverflow')
  wrapper.style.removeProperty('--table-pin-offset')
  wrapper.style.removeProperty('--table-pin-top')
}
export const TableHeaderPin = Extension.create<{ offset?: () => number }>({
  name: 'tableHeaderPin',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        view: (view) => {
          const win = view.dom.ownerDocument.defaultView!
          pinOffsetWatcher.acquire()
          const tracked = new Set<HTMLElement>()
          const position = frame(() => {
            const top = this.options.offset?.() ?? computePinTop()
            for (const wrap of tracked) {
              const table = wrap.querySelector('table')
              const header = table?.rows[0]
              const fits = wrap.scrollWidth <= wrap.clientWidth + 1
              if (
                !header ||
                !table ||
                !header.cells.length ||
                !Array.from(header.cells).every((c) => c.tagName === 'TH') ||
                wrap.parentElement?.closest('table')
              ) {
                clear(wrap)
                wrap.classList.toggle('tableWrapperNoOverflow', fits)
                continue
              }
              wrap.classList.add('tableHeaderPinned')
              wrap.classList.toggle('tableWrapperNoOverflow', fits)
              wrap.style.setProperty('--table-pin-top', top + 'px')
              if (fits) wrap.style.removeProperty('--table-pin-offset')
              else {
                const rect = table.getBoundingClientRect()
                const offset = Math.max(
                  0,
                  Math.min(top - rect.top, rect.height - header.offsetHeight),
                )
                wrap.style.setProperty('--table-pin-offset', offset + 'px')
              }
            }
          })
          const observer =
            typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(position)
          function refresh() {
            for (const wrap of tracked)
              if (!view.dom.contains(wrap)) {
                observer?.unobserve(wrap)
                tracked.delete(wrap)
                clear(wrap)
              }
            for (const wrap of view.dom.querySelectorAll<HTMLElement>('.tableWrapper')) {
              if (!tracked.has(wrap)) {
                observer?.observe(wrap)
                tracked.add(wrap)
              }
            }
            position()
          }
          refresh()
          win.addEventListener('scroll', position, true)
          win.addEventListener('resize', position)
          return {
            update: (next, old) => {
              if (next.state.doc !== old.doc) refresh()
            },
            destroy: () => {
              win.removeEventListener('scroll', position, true)
              win.removeEventListener('resize', position)
              position.cancel()
              observer?.disconnect()
              for (const wrap of tracked) clear(wrap)
              pinOffsetWatcher.release()
            },
          }
        },
      }),
    ]
  },
})
