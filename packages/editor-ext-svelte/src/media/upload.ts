import type { Editor, EditorEvents } from '@tiptap/core'
import type { Node as PMNode } from '@tiptap/pm/model'
import { imageDimensionsFromData } from 'image-dimensions'
import { generateNodeId } from '../core/helpers.js'
import { mediaUrl } from '../core/url.js'
import type { SharedData } from '../core/lifecycle.js'

export type UploadKind = 'image' | 'video' | 'audio' | 'pdf' | 'attachment'
export interface UploadedFile {
  id: string
  fileName: string
  fileSize?: number
  mimeType?: string
}
export type UploadFn = (
  file: File,
  editor: Editor,
  pos: number,
  pageId: string,
  allowMedia?: boolean,
) => Promise<void>
export interface MediaUploadOptions {
  validateFn?: (file: File, allowMedia?: boolean) => boolean | void | Promise<boolean | void>
  onUpload: (file: File, pageId: string, signal: AbortSignal) => Promise<UploadedFile>
  onError?: (reason: unknown, file: File) => void
  urlFor?: (result: UploadedFile, kind: UploadKind) => string
}
type Size = { width: number; height: number }
type Slot = { node: PMNode; pos: number }
function locate(doc: PMNode, kind: UploadKind, id: string): Slot | undefined {
  let result: Slot | undefined
  doc.descendants((node, pos) => {
    if (node.type.name === kind && node.attrs.placeholder?.id === id) result = { node, pos }
    return !result
  })
  return result
}
function insertPending(editor: Editor, kind: UploadKind, pos: number, id: string, name: string) {
  const { doc, schema, tr } = editor.state
  const type = schema.nodes[kind]
  if (!type || !Number.isInteger(pos) || pos < 0 || pos > doc.content.size) return false
  const node = type.create({ placeholder: { id, name } })
  const at = doc.resolve(pos)
  if (node.isBlock && at.depth && at.parent.isTextblock && !at.parent.content.size) {
    tr.replaceRangeWith(at.before(), at.after(), node)
  } else tr.replaceRangeWith(pos, pos, node)
  if (!locate(tr.doc, kind, id)) return false
  editor.view.dispatch(tr)
  return !!locate(editor.state.doc, kind, id)
}
function videoSize(url: string, signal: AbortSignal): Promise<Size | undefined> {
  return new Promise((resolve) => {
    const video = document.createElement('video')
    function finish() {
      const { videoWidth: width, videoHeight: height } = video
      clearTimeout(timeout)
      signal.removeEventListener('abort', finish)
      video.onerror = video.onloadedmetadata = null
      video.removeAttribute('src')
      resolve(width && height ? { width, height } : undefined)
    }
    const timeout = setTimeout(finish, 2500)
    signal.addEventListener('abort', finish, { once: true })
    video.preload = 'metadata'
    video.onerror = video.onloadedmetadata = finish
    video.src = url
  })
}
async function measure(
  kind: UploadKind,
  file: File,
  url: string | undefined,
  signal: AbortSignal,
): Promise<Size | undefined> {
  if (kind === 'image') {
    const data = await file.slice(0, 1024 * 1024).arrayBuffer()
    const size = imageDimensionsFromData(new Uint8Array(data))
    if (size?.height && size.width) return { width: size.width, height: size.height }
  }
  if (kind === 'video' && url && typeof document !== 'undefined') return videoSize(url, signal)
  return undefined
}
function attributes(kind: UploadKind, result: UploadedFile, opts: MediaUploadOptions, size?: Size) {
  const { id, fileName, mimeType, fileSize } = result
  if (!id || !fileName) throw new Error('Expected a file id and fileName')
  const path =
    opts.urlFor?.(result, kind) ??
    '/api/files/' + encodeURIComponent(id) + '/' + encodeURIComponent(fileName)
  const src = mediaUrl(path, kind === 'pdf' || kind === 'audio')
  if (!src) throw new Error('Unsupported upload URL')
  const common = { placeholder: null, attachmentId: id, size: fileSize ?? null }
  if (kind === 'attachment') return { ...common, name: fileName, mime: mimeType ?? null, url: src }
  if (kind === 'pdf') return { ...common, name: fileName, src }
  const dimensions = size ? { ...size, aspectRatio: size.width / size.height } : {}
  return { ...common, src, ...dimensions, ...(kind === 'video' ? { title: fileName } : {}) }
}
const previewKeys = {
  image: 'imagePreviews',
  video: 'videoPreviews',
  audio: 'audioPreviews',
} as const
function preview(kind: UploadKind, file: File, id: string, shared?: SharedData) {
  if (!Object.hasOwn(previewKeys, kind) || typeof URL.createObjectURL !== 'function') return
  const key = previewKeys[kind as keyof typeof previewKeys]
  const url = URL.createObjectURL(file)
  const list = shared ? (shared[key] ??= {}) : {}
  list[id] = url
  return {
    url,
    dispose: () => {
      delete list[id]
      URL.revokeObjectURL(url)
    },
  }
}
export function createUploadHandler(kind: UploadKind, opts: MediaUploadOptions): UploadFn {
  return async (file, editor, pos, pageId, allowMedia) => {
    if (editor.isDestroyed || !editor.isEditable) return
    const id = generateNodeId()
    const controller = new AbortController()
    let pending = false
    let local: ReturnType<typeof preview>
    let released = false
    const release = () => {
      if (released) return
      released = true
      editor.off('transaction', track)
      editor.off('destroy', release)
      controller.abort()
      local?.dispose()
    }
    const track = ({ transaction, appendedTransactions }: EditorEvents['transaction']) => {
      if (!pending) {
        for (const tr of [transaction, ...appendedTransactions]) pos = tr.mapping.map(pos)
      } else if (
        (transaction.docChanged || appendedTransactions.some((t) => t.docChanged)) &&
        !locate(editor.state.doc, kind, id)
      )
        release()
    }
    editor.on('transaction', track)
    editor.on('destroy', release)
    try {
      const validation = opts.validateFn?.(file, allowMedia)
      const valid = typeof validation === 'object' ? await validation : validation
      if (valid === false || released || !editor.isEditable) return
      local = preview(kind, file, id, editor.storage.shared)
      pending = true
      if (!insertPending(editor, kind, pos, id, file.name) || released) return
      const [result, size] = await Promise.all([
        opts.onUpload(file, pageId, controller.signal),
        measure(kind, file, local?.url, controller.signal).catch(() => undefined),
      ])
      if (released || editor.isDestroyed) return
      const slot = locate(editor.state.doc, kind, id)
      if (!slot) return
      const attrs = { ...slot.node.attrs, ...attributes(kind, result, opts, size) }
      const tr = editor.state.tr.setNodeMarkup(slot.pos, undefined, attrs, slot.node.marks)
      editor.view.dispatch(tr.setMeta('addToHistory', false))
    } catch (error) {
      if (released || editor.isDestroyed) return
      const slot = locate(editor.state.doc, kind, id)
      if (slot) {
        const tr = editor.state.tr.delete(slot.pos, slot.pos + slot.node.nodeSize)
        editor.view.dispatch(tr.setMeta('addToHistory', false))
      }
      opts.onError?.(error, file)
    } finally {
      release()
    }
  }
}
export const handleImageUpload = (options: MediaUploadOptions) =>
  createUploadHandler('image', options)
export const handleVideoUpload = (options: MediaUploadOptions) =>
  createUploadHandler('video', options)
export const handleAudioUpload = (options: MediaUploadOptions) =>
  createUploadHandler('audio', options)
export const handlePdfUpload = (options: MediaUploadOptions) => createUploadHandler('pdf', options)
export const handleAttachmentUpload = (options: MediaUploadOptions) =>
  createUploadHandler('attachment', options)
