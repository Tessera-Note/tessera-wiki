import type { Range, ResizableNodeViewDirection, ResizableNodeViewOptions } from '@tiptap/core'
import type { ViewOptions } from '../core/view.js'
import type { MediaErrorLabels } from './errors.js'

export type Alignment = 'left' | 'center' | 'right'
export interface Placeholder {
  id: string
  name: string
}
export interface FileAttrs {
  attachmentId?: string
  size?: number
  placeholder?: Placeholder | null
}
export interface ImageAttributes extends FileAttrs {
  src?: string
  alt?: string
  title?: string
  align?: string
  width?: number | string
  height?: number
  aspectRatio?: number
}
export type VideoAttributes = ImageAttributes
export type DrawioAttributes = ImageAttributes
export type ExcalidrawAttributes = ImageAttributes
export interface AudioAttributes extends FileAttrs {
  src?: string
}
export interface AttachmentAttributes extends Omit<FileAttrs, 'placeholder'> {
  url?: string
  name?: string
  mime?: string
  placeholder?: Placeholder | string | null
}
export interface PdfAttributes extends AudioAttributes {
  name?: string
  width?: number
  height?: number
}
export interface EmbedAttributes {
  src?: string
  provider: string
  align?: string
  width?: number
  height?: number
}
export type ResizeOptions = {
  enabled: boolean
  directions?: ResizableNodeViewDirection[]
  minWidth?: number
  minHeight?: number
  maxWidth?: number
  maxHeight?: number
  alwaysPreserveAspectRatio?: boolean
  createCustomHandle?: (direction: ResizableNodeViewDirection) => HTMLElement
  className?: NonNullable<ResizableNodeViewOptions['options']>['className']
}
export type ImageResizeOptions = ResizeOptions
export type VideoResizeOptions = ResizeOptions
export type DrawioResizeOptions = ResizeOptions
export type ExcalidrawResizeOptions = ResizeOptions
export interface MediaOptions extends ViewOptions {
  resize: ResizeOptions | false
  allowBase64: boolean
  inline: boolean
  errorLabels?: MediaErrorLabels
  resolveSrc?: (src: string) => string
}
export type ImageOptions = MediaOptions
export type VideoOptions = MediaOptions
export type DrawioOptions = MediaOptions
export type ExcalidrawOptions = MediaOptions
export type AttachmentOptions = ViewOptions
export type AudioOptions = ViewOptions
export type EmbedOptions = ViewOptions
export type PdfOptions = ViewOptions
type Placement = { pos: number | Range }
type SizeCommand<R> = (width: number, height: number) => R
type AlignCommand<R> = (align: Alignment) => R
declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    imageBlock: {
      setImage: (attrs: ImageAttributes) => ReturnType
      setImageAt: (attrs: ImageAttributes & Placement) => ReturnType
      setImageAlign: AlignCommand<ReturnType>
      setImageSize: SizeCommand<ReturnType>
      setImageWidth: (width: number) => ReturnType
    }
    videoBlock: {
      setVideo: (attrs: VideoAttributes) => ReturnType
      setVideoAt: (attrs: VideoAttributes & Placement) => ReturnType
      setVideoAlign: AlignCommand<ReturnType>
      setVideoSize: SizeCommand<ReturnType>
      setVideoWidth: (width: number) => ReturnType
    }
    drawio: {
      setDrawio: (attrs?: DrawioAttributes) => ReturnType
      setDrawioAlign: AlignCommand<ReturnType>
      setDrawioSize: SizeCommand<ReturnType>
    }
    excalidraw: {
      setExcalidraw: (attrs?: ExcalidrawAttributes) => ReturnType
      setExcalidrawAlign: AlignCommand<ReturnType>
      setExcalidrawSize: SizeCommand<ReturnType>
    }
    audioBlock: { setAudio: (attrs: AudioAttributes) => ReturnType }
    attachment: { setAttachment: (attrs: AttachmentAttributes) => ReturnType }
    pdfBlock: { setPdf: (attrs: PdfAttributes) => ReturnType }
    embeds: { setEmbed: (attrs?: EmbedAttributes) => ReturnType }
  }
}
