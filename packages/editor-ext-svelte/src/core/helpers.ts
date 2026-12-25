import { customAlphabet } from 'nanoid'
import type { Editor } from '@tiptap/core'
import { TextSelection } from '@tiptap/pm/state'
export const generateNodeId = customAlphabet('abcdefghijklmnopqrstuvwxyz', 12)
export function isEditorReady(editor?: Editor | null): editor is Editor {
  return Boolean(editor?.isInitialized && !editor.isDestroyed)
}
export function isTextSelected(editor: Editor) {
  const { doc, selection: s } = editor.state
  return (
    editor.isEditable &&
    !s.empty &&
    (!(s instanceof TextSelection) || !!doc.textBetween(s.from, s.to))
  )
}
export function setAttributes(
  editor: Editor,
  getPos: (() => number | undefined) | boolean,
  attrs: Record<string, unknown>,
) {
  if (editor.isDestroyed || !editor.isEditable || typeof getPos !== 'function') return
  const pos = getPos()
  const { doc, tr } = editor.state
  if (pos === undefined || pos < 0 || pos >= doc.content.size) return
  const node = doc.nodeAt(pos)
  if (node && !node.isText)
    editor.view.dispatch(tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...attrs }, node.marks))
}
export function icon(name: string) {
  return (
    '<span class="ProseMirror-icon ProseMirror-icon-' + name.replace(/[^\w-]/g, '') + '"></span>'
  )
}
export function execCommandCopy(text: string): void {
  if (typeof document === 'undefined' || !document.body) return
  const active = document.activeElement
  const selection = document.getSelection()
  const ranges = Array.from({ length: selection?.rangeCount ?? 0 }, (_, i) =>
    selection!.getRangeAt(i).cloneRange(),
  )
  const input = document.createElement('textarea')
  input.value = text
  input.style.cssText = 'position:fixed;inset:0 auto auto -9999px'
  document.body.append(input)
  try {
    input.select()
    document.execCommand?.('copy')
  } finally {
    input.remove()
    if (active instanceof HTMLElement) active.focus({ preventScroll: true })
    selection?.removeAllRanges()
    ranges.forEach((r) => selection?.addRange(r))
  }
}
export function copyToClipboard(text: string): void {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    void navigator.clipboard.writeText(text).catch(() => execCommandCopy(text))
  } else execCommandCopy(text)
}
