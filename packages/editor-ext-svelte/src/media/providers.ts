import { sanitizeUrl } from '../core/url.js'

type Window = (url: URL, path: string[]) => string | null | undefined | false

const word = (text?: string | null) => (text && /^[\w-]+$/.test(text) ? text : null)

const loom: Window = (url, [kind, id]) =>
  word(id) && (kind === 'embed' ? url.href : kind === 'share' && `https://loom.com/embed/${id}`)

const airtable: Window = ({ href, pathname, search, hash }, [first]) =>
  first === 'embed' ? href : first && `https://airtable.com/embed${pathname}${search}${hash}`

const figma: Window = ({ href }, [kind = '']) => {
  if (kind === 'embed') return href
  if (!['file', 'proto', 'design', 'deck', 'board', 'slides'].includes(kind)) return
  return `https://www.figma.com/embed?${new URLSearchParams({ url: href, embed_host: 'tessera' })}`
}

const typeform: Window = ({ href }, [kind, form]) => kind === 'to' && form && href

const miro: Window = ({ href }, [app, kind, board]) => {
  if (app !== 'app' || !/^[\w-]+=*$/.test(board ?? '')) return
  if (kind === 'live-embed') return href
  const look = 'embedMode=view_only_without_ui&autoplay=true&embedSource=tessera'
  return kind === 'board' && `https://miro.com/app/live-embed/${board}?${look}`
}

const video = (id?: string | null) =>
  word(id) && `https://www.youtube-nocookie.com/embed/${word(id)}`
const youtube: Window = ({ href, searchParams }, [kind = '', id]) => {
  if (kind === 'embed') return word(id) && href
  if (kind === 'watch') return video(searchParams.get('v'))
  return ['v', 'shorts', 'live'].includes(kind) && video(id)
}

const vimeo: Window = (_, path) => {
  const id = path.findLast((part) => /^\d+$/.test(part))
  return id && `https://player.vimeo.com/video/${id}`
}

const framer: Window = ({ href }, [kind, id]) => kind === 'embed' && id && href

const drive: Window = ({ pathname, searchParams }, [first]) => {
  const asked = word(searchParams.get('id'))
  const folder =
    /\/folders\/([\w-]+)/.exec(pathname)?.[1] ?? (first === 'embeddedfolderview' && asked)
  if (folder) return `https://drive.google.com/embeddedfolderview?id=${folder}`
  const file = /\/file\/d\/([\w-]+)/.exec(pathname)?.[1] ?? (first === 'open' && asked)
  return file && `https://drive.google.com/file/d/${file}/preview`
}

const google =
  (kind: string): Window =>
  ({ href, pathname, searchParams, hash }) => {
    const found = /^\/(\w+)\/(?:u\/\d+\/)?d\/(e\/)?([\w-]+)(?:\/|$)/.exec(pathname)
    if (found?.[1] !== kind) return
    const [, , published, id] = found
    const root = `https://docs.google.com/${kind}/d/`
    if (kind === 'forms')
      return pathname.endsWith('/viewform') ? href : `${root}e/${id}/viewform?embedded=true`
    if (published) return href
    if (kind === 'presentation') return `${root}${id}/embed`
    const sheet = new URLSearchParams(hash.slice(1)).get('gid') ?? searchParams.get('gid') ?? ''
    const place = kind === 'spreadsheets' && /^\d+$/.test(sheet) ? `#gid=${sheet}` : ''
    return `${root}${id}/preview${place}`
  }

const SERVICES: [name: string, host: RegExp, window: Window][] = [
  ['loom', /^loom\.com$/, loom],
  ['airtable', /^airtable\.com$/, airtable],
  ['figma', /(^|\.)figma\.com$/, figma],
  ['typeform', /(^|\.)typeform\.com$/, typeform],
  ['miro', /^miro\.com$/, miro],
  ['youtube', /^(m\.|music\.)?youtube(-nocookie)?\.com$/, youtube],
  ['youtube', /^youtu\.be$/, (_, [id]) => video(id)],
  ['vimeo', /^(player\.)?vimeo\.com$/, vimeo],
  ['framer', /^framer\.com$/, framer],
  ['google drive', /^drive\.google\.com$/, drive],
  ['google sheets', /^docs\.google\.com$/, google('spreadsheets')],
  ['google docs', /^docs\.google\.com$/, google('document')],
  ['google slides', /^docs\.google\.com$/, google('presentation')],
  ['google forms', /^docs\.google\.com$/, google('forms')],
]

function read(address: string): URL | null {
  const text = address.trim()
  if (!text || /^[/?#](?!\/)/.test(text) || text.includes('\\')) return null
  const whole = /^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text.replace(/^\/\//, '')}`
  if (!URL.canParse(whole)) return null
  const url = new URL(whole)
  const plain = /^https?:$/.test(url.protocol) && !url.username && !url.password && !url.port
  return plain ? url : null
}

export function getEmbedUrlAndProvider(address: string): { embedUrl: string; provider: string } {
  const url = read(address)
  if (!url) return { embedUrl: '', provider: 'iframe' }
  const host = url.hostname.replace(/^www\./, '')
  for (const [provider, own, window] of SERVICES) {
    const embedUrl =
      own.test(host) && sanitizeUrl(window(url, url.pathname.split('/').slice(1)) || '')
    if (embedUrl) return { embedUrl, provider }
  }
  return { embedUrl: sanitizeUrl(url.href), provider: 'iframe' }
}
