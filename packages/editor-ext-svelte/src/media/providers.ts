import { sanitizeUrl } from '../core/url.js'

export interface IEmbedProvider {
  id: string
  name: string
  regex: RegExp
  getEmbedUrl: (match: RegExpMatchArray, url?: string) => string
}
export interface IEmbedResult {
  embedUrl: string
  provider: string
}
type Resolve = (url: URL) => string | null
const identifier = (value?: string | null) => (value && /^[\w-]+$/.test(value) ? value : null)

function service(id: string, name: string, regex: RegExp, resolve: Resolve): IEmbedProvider {
  return {
    id,
    name,
    regex,
    getEmbedUrl: (match, url) => {
      const input = url ?? match.input ?? match[0]
      const remote = absolute(input)
      if (!remote || !regex.test(remote.href)) return ''
      return resolve(remote) ?? ''
    },
  }
}
function absolute(input: string): URL | null {
  const s = input.trim()
  if (!s || /^[/?#](?!\/)/.test(s) || s.includes('\\')) return null
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(s) ? s : 'https://' + s.replace(/^\/\//, ''))
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port) return null
    return url
  } catch {
    return null
  }
}
function google(id: string, name: string, path: string): IEmbedProvider {
  return service(
    id,
    name,
    new RegExp('^https?://docs\\.google\\.com/' + path + '/(?:u/\\d+/)?d/', 'i'),
    (url) => {
      const parsed = /\/d\/(e\/)?([\w-]+)(?:\/|$)/.exec(url.pathname)
      if (!parsed) return null
      const [, published, key] = parsed
      const root = 'https://docs.google.com/' + path + '/d/'
      if (id === 'gforms') {
        if (url.pathname.endsWith('/viewform')) return url.href
        return root + 'e/' + key + '/viewform?embedded=true'
      }
      if (published) return url.href
      const gid = new URLSearchParams(url.hash.slice(1)).get('gid') ?? url.searchParams.get('gid')
      const suffix = id === 'gsheets' && gid && /^\d+$/.test(gid) ? '#gid=' + gid : ''
      return root + key + (id === 'gslides' ? '/embed' : '/preview') + suffix
    },
  )
}

export const embedProviders: IEmbedProvider[] = [
  service('loom', 'Loom', /^https?:\/\/(?:www\.)?loom\.com\/(?:share|embed)\//i, (u) => {
    const key = identifier(u.pathname.split('/')[2])
    return key
      ? u.pathname.startsWith('/embed/')
        ? u.href
        : 'https://loom.com/embed/' + key
      : null
  }),
  service('airtable', 'Airtable', /^https?:\/\/(?:www\.)?airtable\.com\/[\w-]+/i, (u) =>
    u.pathname.startsWith('/embed/')
      ? u.href
      : 'https://airtable.com/embed' + u.pathname + u.search + u.hash,
  ),
  service(
    'figma',
    'Figma',
    /^https?:\/\/(?:[\w-]+\.)*figma\.com\/(?:file|proto|design|deck|board|slides|embed)\b/i,
    (u) =>
      u.pathname === '/embed'
        ? u.href
        : 'https://www.figma.com/embed?' +
          new URLSearchParams({ url: u.href, embed_host: 'tessera' }),
  ),
  service('typeform', 'Typeform', /^https?:\/\/(?:[\w-]+\.)*typeform\.com\/to\/.+/i, (u) => u.href),
  service('miro', 'Miro', /^https?:\/\/(?:www\.)?miro\.com\/app\/(?:board|live-embed)\//i, (u) => {
    const board = u.pathname.split('/')[3]
    if (!board || !/^[\w-]+=*$/.test(board)) return null
    return u.pathname.includes('/live-embed/')
      ? u.href
      : 'https://miro.com/app/live-embed/' +
          board +
          '?embedMode=view_only_without_ui&autoplay=true&embedSource=tessera'
  }),
  service(
    'youtube',
    'YouTube',
    /^https?:\/\/(?:(?:www|music|m)\.)?(?:youtube(?:-nocookie)?\.com|youtu\.be)\//i,
    (u) => {
      const [, kind, key] = u.pathname.split('/')
      const id = identifier(
        u.hostname.endsWith('youtu.be')
          ? kind
          : kind === 'watch'
            ? u.searchParams.get('v')
            : ['embed', 'v', 'shorts', 'live'].includes(kind ?? '')
              ? key
              : null,
      )
      if (!id) return null
      return kind === 'embed' ? u.href : 'https://www.youtube-nocookie.com/embed/' + id
    },
  ),
  service('vimeo', 'Vimeo', /^https?:\/\/(?:(?:player|www)\.)?vimeo\.com\//i, (u) => {
    const key = u.pathname.split('/').findLast((n) => /^\d+$/.test(n))
    return key ? 'https://player.vimeo.com/video/' + key : null
  }),
  service('framer', 'Framer', /^https?:\/\/(?:www\.)?framer\.com\/embed\/[\w-]+/i, (u) => u.href),
  service('gdrive', 'Google Drive', /^https?:\/\/drive\.google\.com\//i, (u) => {
    const folder =
      /\/folders\/([\w-]+)/.exec(u.pathname)?.[1] ??
      (u.pathname === '/embeddedfolderview' ? identifier(u.searchParams.get('id')) : null)
    if (folder) return 'https://drive.google.com/embeddedfolderview?id=' + folder
    const id =
      /\/file\/d\/([\w-]+)/.exec(u.pathname)?.[1] ??
      (u.pathname === '/open' ? identifier(u.searchParams.get('id')) : null)
    return id ? 'https://drive.google.com/file/d/' + id + '/preview' : null
  }),
  google('gsheets', 'Google Sheets', 'spreadsheets'),
  google('gdocs', 'Google Docs', 'document'),
  google('gslides', 'Google Slides', 'presentation'),
  google('gforms', 'Google Forms', 'forms'),
  service('iframe', 'Iframe', /^https?:\/\//i, (u) => u.href),
]
export function getEmbedProviderById(id: string, providers = embedProviders) {
  const lookup = id.toLowerCase()
  return providers.find((p) => p.id.toLowerCase() === lookup || p.name.toLowerCase() === lookup)
}
export function getEmbedUrlAndProvider(input: string, providers = embedProviders): IEmbedResult {
  const url = absolute(input)
  if (url) {
    for (const p of providers) {
      if (p.id === 'iframe') continue
      const match = url.href.match(p.regex)
      if (!match) continue
      const value = sanitizeUrl(p.getEmbedUrl(match, url.href))
      if (value && absolute(value)) return { embedUrl: value, provider: p.name.toLowerCase() }
    }
  }
  return { embedUrl: url ? sanitizeUrl(url.href) : '', provider: 'iframe' }
}
