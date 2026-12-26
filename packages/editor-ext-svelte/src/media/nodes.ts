import { mergeAttributes, nodeInputRule, type Attributes, type Command } from '@tiptap/core'
import { dimension, fields, positive, transient } from '../core/attributes.js'
import { leaf, put } from '../core/blocks.js'
import { mediaUrl, normalizeFileUrl, sanitizeUrl } from '../core/url.js'

type Spec = [tag: string, attributes: Record<string, unknown>]

const uploaded = {
  ...fields({
    attachmentId: {},
    size: { decode: (bytes) => (Number(bytes) >= 0 ? Number(bytes) : null) },
  }),
  placeholder: transient,
}
const align = {
  initial: 'center',
  decode: (side: string) => (side === 'left' || side === 'right' ? side : 'center'),
}
const ownFile = (address: string) => mediaUrl(address, true)
const outside = { target: '_blank', rel: 'noopener noreferrer' }

const sourceOf = (element: HTMLElement) =>
  element.getAttribute('src') || element.querySelector('source')?.getAttribute('src') || null

const block = (name: string, attributes: Attributes) =>
  leaf(name, { draggable: true, defining: true, isolating: true, attributes })

const putFrom =
  (type: string, check: (address: string) => string) =>
  (attrs: { src?: string } = {}): Command =>
  (props) => {
    const src = check(attrs.src ?? '')
    return (!attrs.src || !!src) && put(type, { ...attrs, src })(props)
  }

function picture(prefix: '' | 'data-', own: object = {}) {
  return {
    ...uploaded,
    ...fields({
      src: { name: prefix + 'src', initial: '', decode: (address) => mediaUrl(address) },
      alt: prefix + 'alt',
      title: prefix + 'title',
      width: { name: prefix + 'width', decode: dimension },
      height: { name: prefix + 'height', decode: positive },
      align,
      aspectRatio: { decode: positive },
      ...own,
    }),
  }
}

export const TiptapImage = block('image', picture('')).extend({
  parseHTML: () => [
    {
      tag: 'img[src]',
      getAttrs: (element) => (mediaUrl(element.getAttribute('src')!) ? {} : false),
    },
  ],
  renderHTML({ HTMLAttributes }) {
    return ['img', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes)]
  },
  addCommands() {
    return { setImage: putFrom(this.name, mediaUrl) }
  },
  addInputRules() {
    return [
      nodeInputRule({
        type: this.type,
        find: /(?:^|\s)(!\[([^\]]*)\]\((\S+?)(?:\s+"([^"]*)")?\))$/,
        getAttributes: ([, , alt, address, title]) => ({ alt, title, src: mediaUrl(address!) }),
      }),
    ]
  },
})

export const TiptapVideo = block(
  'video',
  picture('', {
    src: {
      name: 'src',
      initial: '',
      decode: (address: string) => mediaUrl(address),
      read: sourceOf,
    },
    alt: 'aria-label',
  }),
).extend({
  parseHTML: () => [{ tag: 'video' }],
  renderHTML({ HTMLAttributes }) {
    const attrs = mergeAttributes(this.options.HTMLAttributes, HTMLAttributes)
    return [
      'video',
      { ...attrs, controls: '', preload: 'metadata' },
      ['source', { src: attrs.src }],
    ]
  },
  addCommands() {
    return { setVideo: putFrom(this.name, mediaUrl) }
  },
})

function diagram(name: 'drawio' | 'excalidraw') {
  return block(name, picture('data-')).extend({
    renderHTML(props) {
      const [tag, attrs] = this.parent!(props) as unknown as Spec
      const { 'data-src': src, 'data-width': width, 'data-height': height } = attrs
      const alt = attrs['data-alt'] || attrs['data-title'] || ''
      return [tag, attrs, ['img', { src, alt, width, height }]]
    },
  })
}
export const Drawio = diagram('drawio').extend({
  addCommands() {
    return { setDrawio: putFrom(this.name, mediaUrl) }
  },
})
export const Excalidraw = diagram('excalidraw').extend({
  addCommands() {
    return { setExcalidraw: putFrom(this.name, mediaUrl) }
  },
})

export const TiptapAudio = block('audio', {
  ...uploaded,
  ...fields({ src: { name: 'src', initial: '', decode: ownFile, read: sourceOf } }),
}).extend({
  parseHTML: () => [{ tag: 'audio' }],
  renderHTML({ HTMLAttributes }) {
    const src = normalizeFileUrl(HTMLAttributes.src) || null
    const own = { controls: '', preload: 'metadata', src }
    return [
      'audio',
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, own),
      ['source', { src }],
    ]
  },
  addCommands() {
    return { setAudio: putFrom(this.name, ownFile) }
  },
})

export const TiptapPdf = block('pdf', {
  ...uploaded,
  ...fields({
    src: { name: 'src', initial: '', decode: ownFile },
    name: {},
    width: { name: 'width', initial: 800, decode: positive },
    height: { name: 'height', initial: 600, decode: positive },
  }),
}).extend({
  renderHTML(props) {
    const [tag, attrs] = this.parent!(props) as unknown as Spec
    const { width, height, 'data-name': title = 'PDF' } = attrs
    const src = normalizeFileUrl(ownFile(String(attrs.src ?? '')))
    if (!src) return [tag, attrs]
    return [tag, attrs, ['iframe', { src, width, height, title, loading: 'lazy' }]]
  },
  addCommands() {
    return { setPdf: putFrom(this.name, ownFile) }
  },
})

export const Attachment = block('attachment', {
  ...uploaded,
  ...fields({
    url: { name: 'data-attachment-url', initial: '', decode: sanitizeUrl },
    mime: 'data-attachment-mime',
    name: 'data-attachment-name',
    size: { name: 'data-attachment-size', decode: Number },
  }),
}).extend({
  renderHTML(props) {
    const [tag, attrs] = this.parent!(props) as unknown as Spec
    const link = { ...outside, class: 'attachment', href: attrs['data-attachment-url'] }
    return [tag, attrs, ['a', link, String(attrs['data-attachment-name'] ?? '')]]
  },
  addCommands() {
    return { setAttachment: (attrs) => put(this.name, { ...attrs, url: sanitizeUrl(attrs.url) }) }
  },
})

export const Embed = block(
  'embed',
  fields({
    src: { initial: '', decode: sanitizeUrl },
    provider: { initial: '' },
    align,
    width: { initial: 800, decode: positive },
    height: { initial: 600, decode: positive },
  }),
).extend({
  renderHTML(props) {
    const [tag, attrs] = this.parent!(props) as unknown as Spec
    const src = String(attrs['data-src'] ?? '')
    return [tag, attrs, ['a', { ...outside, href: src || null }, src]]
  },
  addCommands() {
    return { setEmbed: (attrs) => put(this.name, { ...attrs, src: sanitizeUrl(attrs?.src) }) }
  },
})
