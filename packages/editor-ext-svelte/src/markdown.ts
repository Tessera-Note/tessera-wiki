import { Marked, type TokenizerAndRendererExtension } from 'marked'
import Turndown from 'turndown'
import { gfm } from 'turndown-plugin-gfm'
import sanitize from 'sanitize-html'
import { getValidCalloutType } from './core/callout-type.js'
import { sanitizeUrl } from './core/url.js'

const escape = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
function maths(block: boolean): TokenizerAndRendererExtension {
  const name = block ? 'mathBlock' : 'mathInline'
  const tag = block ? 'div' : 'span'
  const rule = block
    ? /^\$\$([^$][\s\S]*?)\$\$(?=\s|$)/
    : /^\$(?![\s$])((?:\\.|[^$\n\\])+?)(?<!\s)\$(?![\d$])/
  return {
    name,
    level: block ? 'block' : 'inline',
    start: (s) => s.indexOf(block ? '$$' : '$'),
    tokenizer(s) {
      const m = rule.exec(s)
      if (m) return { type: name, text: m[1]!.trim(), raw: m[0] }
    },
    renderer(token) {
      return (
        '<' +
        tag +
        ' data-type="' +
        name +
        '" data-katex="true">' +
        escape(token.text ?? '') +
        '</' +
        tag +
        '>'
      )
    },
  }
}
const callout: TokenizerAndRendererExtension = {
  name: 'callout',
  level: 'block',
  start: (s) => s.indexOf(':::'),
  tokenizer(s) {
    const m =
      /^:::([\w-]*)[ \t]*\n([\s\S]*?)\n:::[ \t]*(?:\n|$)/.exec(s) ??
      /^:::([\w-]+)[ \t]+(.+?):::[ \t]*(?:\n|$)/.exec(s)
    if (m)
      return {
        type: 'callout',
        raw: m[0],
        kind: getValidCalloutType(m[1]),
        tokens: this.lexer.blockTokens(m[2]!, []),
      }
  },
  renderer: tRenderer,
}
function tRenderer(this: import('marked').RendererThis, token: import('marked').Tokens.Generic) {
  return (
    '<div data-type="callout" data-callout-type="' +
    token.kind +
    '">' +
    this.parser.parse(token.tokens ?? []) +
    '</div>\n'
  )
}
const markdown = new Marked({
  gfm: true,
  breaks: true,
  async: false,
  extensions: [maths(false), maths(true), callout],
  renderer: {
    checkbox: () => '',
    list(token) {
      if (token.ordered || !token.items.some((i) => i.task)) return false
      const items = token.items.map(
        (i) =>
          '<li data-type="taskItem" data-checked="' +
          !!i.checked +
          '">' +
          this.parser.parse(i.tokens) +
          '</li>',
      )
      return '<ul data-type="taskList">' + items.join('') + '</ul>\n'
    },
  },
})
const tags = [
  ...sanitize.defaults.allowedTags,
  'img',
  'details',
  'summary',
  'video',
  'audio',
  'source',
  'del',
  's',
  'input',
]
function filter(html: string, forExport = false) {
  return sanitize(html, {
    allowedTags: forExport ? [...tags, 'iframe'] : tags,
    allowedAttributes: {
      '*': ['data-*', 'title', 'lang', 'dir'],
      a: ['href'],
      code: ['class'],
      pre: ['class'],
      ol: ['start'],
      td: ['rowspan', 'colspan', 'align'],
      th: ['rowspan', 'colspan', 'align'],
      img: ['alt', 'src', 'width', 'height'],
      audio: ['src', 'controls'],
      video: ['src', 'aria-label', 'controls', 'width', 'height'],
      source: ['src'],
      details: ['open'],
      iframe: ['src'],
      input: ['type', 'disabled', 'checked'],
    },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowProtocolRelative: false,
    allowedSchemesByTag: {
      img: ['https', 'http'],
      audio: ['https', 'http'],
      video: ['https', 'http'],
      source: ['https', 'http'],
    },
    exclusiveFilter: (frame) => frame.tag === 'input' && frame.attribs.type !== 'checkbox',
  })
}
export function markdownToHtml(input: string): string {
  const source = input.replace(
    /^\uFEFF?---[ \t]*\r?\n(?=[\w-]+:)[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/,
    '',
  )
  return filter(markdown.parse(source, { async: false })).replace(
    /<p>\s*(<img\b[^>]*>)\s*<\/p>/g,
    '$1',
  )
}
function asset(node: HTMLElement) {
  const src = sanitizeUrl(
    node.getAttribute('src') ?? node.querySelector('source')?.getAttribute('src'),
  )
  if (!src) return ''
  const image = node.nodeName === 'IMG'
  const alt = image
    ? (node.getAttribute('alt') ?? '')
    : (node.getAttribute('aria-label') ??
      (node.nodeName === 'IFRAME' ? src : src.split(/[?#]/)[0]?.split('/').pop() || src))
  const label = alt.replace(/[[\]!\\]/g, '\\$&').replace(/\s+/g, ' ')
  const title = node.getAttribute('title')
  const url = src.replace(
    /[\s()<>]/g,
    (ch) => '%' + ch.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0'),
  )
  return (
    (image ? '!' : '') +
    '[' +
    label +
    '](' +
    url +
    (title ? ' "' + title.replace(/["\\]/g, '\\$&').replace(/[\r\n]/g, ' ') + '"' : '') +
    ')'
  )
}
const block = (s: string) => '\n\n' + s.trim() + '\n\n'
export function htmlToMarkdown(html: string): string {
  const service = new Turndown({
    headingStyle: 'atx',
    hr: '---',
    codeBlockStyle: 'fenced',
    bulletListMarker: '-',
    blankReplacement: (_, node) =>
      ['VIDEO', 'AUDIO', 'IFRAME'].includes(node.nodeName) ? block(asset(node)) : '',
  })
  service.use(gfm)
  service.addRule('assets', {
    filter: ['img', 'video', 'audio', 'iframe'],
    replacement: (_, node) => (node.nodeName === 'IMG' ? asset(node) : block(asset(node))),
  })
  service.addRule('details', { filter: 'details', replacement: (_, el) => block(el.outerHTML) })
  service.addRule('listBody', {
    filter: (n) => n.nodeName === 'P' && n.parentElement?.nodeName === 'LI',
    replacement: (text) => text,
  })
  service.addRule('semantic', {
    filter: (el) =>
      ['callout', 'taskItem', 'mathInline', 'mathBlock', 'status', 'mention'].includes(
        el.getAttribute('data-type') ?? '',
      ),
    replacement: (body, el) => {
      const text = el.textContent ?? ''
      switch (el.getAttribute('data-type')) {
        case 'callout':
          return block(
            ':::' +
              getValidCalloutType(el.getAttribute('data-callout-type')) +
              '\n' +
              body.trim() +
              '\n:::',
          )
        case 'mathInline':
          return '$' + text + '$'
        case 'mathBlock':
          return block('$$\n' + text + '\n$$')
        case 'taskItem':
          return (
            '- [' +
            (el.getAttribute('data-checked') === 'true' ? 'x' : ' ') +
            '] ' +
            body
              .trim()
              .replace(/^\[[x ]\]\s*/i, '')
              .replace(/\n/g, '\n  ') +
            '\n'
          )
        default:
          return body
      }
    },
  })
  return service.turndown(filter(html, true))
}
