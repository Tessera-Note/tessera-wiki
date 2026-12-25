import { sanitizeUrl as clean } from '@braintree/sanitize-url'

export function sanitizeUrl(value?: string | null): string {
  if (typeof value !== 'string' || !value.trim()) return ''
  const raw = value.trim()
  const url = clean(raw)
  if (url === 'about:blank' || /^[\\/]{2}/.test(url) || url.includes('\\')) return ''
  const scheme = /^([^/?#:]+):/.exec(url)?.[1]?.toLowerCase()
  if (scheme && !['https', 'http', 'mailto', 'tel'].includes(scheme)) return ''
  if (/^\/(?![\\/])/.test(raw) && !/[\u0000-\u001f\\]/.test(raw)) return raw
  if (/^https?:\/\//i.test(raw)) {
    try {
      return new URL(raw).href
    } catch {
      return ''
    }
  }
  return url
}
export function isInternalFileUrl(value?: string | null): boolean {
  if (!value) return false
  const path = value.trim().split(/[?#]/, 1)[0]!
  if (!/^\/(?:api\/)?files\/[^/]/.test(path)) return false
  try {
    return path.split('/').every((segment) => {
      const s = decodeURIComponent(segment)
      return s !== '..' && s !== '.' && !/[/\\\u0000-\u001f]/.test(s)
    })
  } catch {
    return false
  }
}
export function normalizeFileUrl(src: string): string {
  return (src || '').replace(/^\/files\//, '/api/files/')
}
export function mediaUrl(raw: string, internal = false, allowBase64 = false) {
  if (allowBase64 && /^data:image\/(?:gif|jpeg|png|webp);base64,[a-z0-9+/]+=*$/i.test(raw))
    return raw
  const url = sanitizeUrl(raw)
  if (/^\/(?:api\/)?files\//.test(url) || internal) return isInternalFileUrl(url) ? url : ''
  return /^(mailto|tel):/i.test(url) ? '' : url
}
