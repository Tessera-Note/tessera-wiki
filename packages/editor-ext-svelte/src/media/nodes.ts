import { Node, mergeAttributes, nodeInputRule, type Command, type Range } from '@tiptap/core'
import { fields, positive, dimension, transient } from '../core/attributes.js'
import { mediaUrl, normalizeFileUrl, sanitizeUrl } from '../core/url.js'
import { customView, viewDefaults, type ViewOptions } from '../core/view.js'
import { visualView } from './view.js'
import type { ImageAttributes, Alignment, MediaOptions } from './types.js'

const atom = { group: 'block', atom: true, draggable: true, defining: true, isolating: true }
const numberField = { decode: positive }
const alignment = {
  initial: 'center',
  decode: (s: string) => (s === 'left' || s === 'right' ? s : 'center'),
}
const fileFields = () => ({
  ...fields({
    attachmentId: {},
    size: { decode: (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : null) },
  }),
  placeholder: transient,
})
const sourceFromTag = (e: HTMLElement) =>
  e.getAttribute('src') || e.querySelector('source')?.getAttribute('src') || null
const secureSource = (raw: string) => mediaUrl(raw, true)
const framedLink = { target: '_blank', rel: 'noopener noreferrer' }
function insert(type: string, attrs: object, at?: Range | number): Command {
  return ({ commands }) =>
    at == null
      ? commands.insertContent({ type, attrs })
      : commands.insertContentAt(at, { type, attrs })
}
function visual(name: 'drawio' | 'excalidraw' | 'image' | 'video') {
  const picture = name === 'image'
  const video = name === 'video'
  const diagram = !video && !picture
  const attr = (key: string) => (diagram ? 'data-' : '') + key
  return Node.create<MediaOptions>({
    ...atom,
    name,
    inline() {
      return picture && this.options.inline
    },
    group() {
      return picture && this.options.inline ? 'inline' : 'block'
    },
    addOptions: () => ({ ...viewDefaults(), inline: false, allowBase64: false, resize: false }),
    addAttributes() {
      return {
        ...fileFields(),
        ...fields({
          src: {
            name: attr('src'),
            initial: '',
            decode: (s) => mediaUrl(s, false, picture && this.options.allowBase64),
            read: video ? sourceFromTag : undefined,
          },
          alt: video ? 'aria-label' : attr('alt'),
          title: attr('title'),
          width: { name: attr('width'), decode: dimension },
          height: { name: attr('height'), ...numberField },
          align: alignment,
          aspectRatio: numberField,
        }),
      }
    },
    parseHTML() {
      if (diagram) return [{ tag: 'div[data-type="' + name + '"]' }]
      if (video) return [{ tag: 'video' }]
      return [
        {
          tag: 'img[src]',
          getAttrs: (e) =>
            mediaUrl(e.getAttribute('src') || '', false, this.options.allowBase64) ? {} : false,
        },
      ]
    },
    renderHTML({ HTMLAttributes }) {
      const attrs = mergeAttributes(this.options.HTMLAttributes, HTMLAttributes)
      if (picture) return ['img', attrs]
      if (video)
        return [
          'video',
          { ...attrs, controls: '', preload: 'metadata' },
          ['source', { src: attrs.src }],
        ]
      return [
        'div',
        { ...attrs, 'data-type': name },
        [
          'img',
          {
            src: attrs['data-src'],
            alt: attrs['data-alt'] || attrs['data-title'] || '',
            width: attrs['data-width'],
            height: attrs['data-height'],
          },
        ],
      ]
    },
    addNodeView() {
      return visualView(this.options)
    },
    addInputRules() {
      if (!picture) return []
      return [
        nodeInputRule({
          type: this.type,
          find: /(?:^|\s)(!\[([^\]]*)\]\((\S+?)(?:\s+"([^"]*)")?\))$/,
          getAttributes: (m) => ({
            alt: m[2],
            src: mediaUrl(m[3]!, false, this.options.allowBase64),
            title: m[4],
          }),
        }),
      ]
    },
    addCommands() {
      const set =
        (attrs: ImageAttributes = {}, at?: Range | number): Command =>
        (props) => {
          const src = mediaUrl(attrs.src ?? '', false, picture && this.options.allowBase64)
          if (attrs.src && !src) return false
          return insert(name, { ...attrs, src }, at)(props)
        }
      const positioned = ({ pos, ...attrs }: ImageAttributes & { pos: Range | number }) =>
        set(attrs, pos)
      const align =
        (align: Alignment): Command =>
        ({ commands }) =>
          commands.updateAttributes(name, { align })
      const size =
        (width: number, height: number): Command =>
        ({ commands }) =>
          !!positive(String(width)) &&
          !!positive(String(height)) &&
          commands.updateAttributes(name, { width, height, aspectRatio: width / height })
      const width =
        (w: number): Command =>
        ({ commands }) =>
          Number.isFinite(w) &&
          w >= 0 &&
          commands.updateAttributes(name, {
            width: video ? Math.min(100, w) + '%' : w,
            height: null,
          })
      switch (name) {
        case 'image':
          return {
            setImage: set,
            setImageAt: positioned,
            setImageWidth: width,
            setImageAlign: align,
            setImageSize: size,
          }
        case 'video':
          return {
            setVideo: set,
            setVideoAt: positioned,
            setVideoWidth: width,
            setVideoAlign: align,
            setVideoSize: size,
          }
        case 'drawio':
          return { setDrawio: set, setDrawioAlign: align, setDrawioSize: size }
        case 'excalidraw':
          return { setExcalidraw: set, setExcalidrawAlign: align, setExcalidrawSize: size }
      }
    },
  })
}
export const TiptapImage = visual('image')
export const TiptapVideo = visual('video')
export const Drawio = visual('drawio')
export const Excalidraw = visual('excalidraw')

const optionalView = {
  addOptions: viewDefaults,
  addNodeView(this: { options: ViewOptions }) {
    return customView(this.options)
  },
}
export const TiptapAudio = Node.create<ViewOptions>({
  ...atom,
  ...optionalView,
  name: 'audio',
  addAttributes: () => ({
    ...fileFields(),
    ...fields({ src: { name: 'src', initial: '', decode: secureSource, read: sourceFromTag } }),
  }),
  parseHTML: () => [{ tag: 'audio' }],
  renderHTML({ HTMLAttributes }) {
    const src = normalizeFileUrl(HTMLAttributes.src)
    return [
      'audio',
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        controls: '',
        preload: 'metadata',
        src: src || null,
      }),
      ['source', { src: src || null }],
    ]
  },
  addCommands() {
    return {
      setAudio: (a) => (props) =>
        !a.src || secureSource(a.src) ? insert(this.name, a)(props) : false,
    }
  },
})
export const Attachment = Node.create<ViewOptions>({
  ...atom,
  ...optionalView,
  name: 'attachment',
  addAttributes: () => ({
    ...fileFields(),
    ...fields({
      url: { name: 'data-attachment-url', initial: '', decode: sanitizeUrl },
      mime: 'data-attachment-mime',
      name: 'data-attachment-name',
      size: { name: 'data-attachment-size', decode: Number },
    }),
  }),
  parseHTML: () => [{ tag: 'div[data-type="attachment"]' }],
  renderHTML({ HTMLAttributes: a, node }) {
    return [
      'div',
      mergeAttributes(this.options.HTMLAttributes, a, { 'data-type': this.name }),
      [
        'a',
        { ...framedLink, class: 'attachment', href: a['data-attachment-url'] },
        String(a['data-attachment-name'] ?? node.attrs.placeholder?.name ?? ''),
      ],
    ]
  },
  addCommands() {
    return { setAttachment: (a) => insert(this.name, { ...a, url: sanitizeUrl(a.url) }) }
  },
})
export const TiptapPdf = Node.create<ViewOptions>({
  ...atom,
  ...optionalView,
  name: 'pdf',
  addAttributes: () => ({
    ...fileFields(),
    ...fields({
      src: { name: 'src', initial: '', decode: secureSource },
      name: {},
      width: { name: 'width', initial: 800, ...numberField },
      height: { name: 'height', initial: 600, ...numberField },
    }),
  }),
  parseHTML: () => [{ tag: 'div[data-type="pdf"]' }],
  renderHTML({ HTMLAttributes: a }) {
    const src = normalizeFileUrl(secureSource(a.src ?? ''))
    const attrs = mergeAttributes(this.options.HTMLAttributes, a, { 'data-type': this.name })
    return src
      ? [
          'div',
          attrs,
          [
            'iframe',
            {
              src,
              width: a.width,
              height: a.height,
              title: a['data-name'] ?? 'PDF',
              loading: 'lazy',
            },
          ],
        ]
      : ['div', attrs]
  },
  addCommands() {
    return {
      setPdf: (a) => (props) =>
        !a.src || secureSource(a.src) ? insert(this.name, a)(props) : false,
    }
  },
})
export const Embed = Node.create<ViewOptions>({
  ...atom,
  ...optionalView,
  name: 'embed',
  addAttributes: () =>
    fields({
      src: { initial: '', decode: sanitizeUrl },
      provider: { initial: '' },
      align: alignment,
      width: { ...numberField, initial: 800 },
      height: { ...numberField, initial: 600 },
    }),
  parseHTML: () => [{ tag: 'div[data-type="embed"]' }],
  renderHTML({ HTMLAttributes: a }) {
    const src = sanitizeUrl(a['data-src'])
    return [
      'div',
      mergeAttributes(this.options.HTMLAttributes, a, { 'data-type': this.name }),
      ['a', { ...framedLink, href: src || null }, src],
    ]
  },
  addCommands() {
    return { setEmbed: (attrs) => insert(this.name, { ...attrs, src: sanitizeUrl(attrs?.src) }) }
  },
})
