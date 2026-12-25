import type { Node as PMNode } from '@tiptap/pm/model'
import type { Buffer } from 'node:buffer'
export type DocxImageResolver = (src: string) => Uint8Array | Promise<Uint8Array>
export interface DocxOptions {
  maxImageWidth?: number
  onImageError?: (source: string, reason: unknown) => void
  title?: string
}
export async function pageNodeToDocxBuffer(
  doc: PMNode,
  getImageBuffer?: DocxImageResolver,
  options: DocxOptions = {},
): Promise<Buffer> {
  const { createWord, Packer } = await import('./converters/word.js')
  return Packer.toBuffer(await createWord(doc, getImageBuffer, options))
}
export async function pageNodeToDocxBlob(
  doc: PMNode,
  getImageBuffer?: DocxImageResolver,
  options: DocxOptions = {},
): Promise<Blob> {
  const { createWord, Packer } = await import('./converters/word.js')
  return Packer.toBlob(await createWord(doc, getImageBuffer, options))
}
