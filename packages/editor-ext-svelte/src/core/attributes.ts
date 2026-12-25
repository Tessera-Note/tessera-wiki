import type { Attribute, Attributes } from '@tiptap/core'

export type HtmlOptions = { HTMLAttributes: Record<string, unknown> }
export const transient: Attribute = { default: null, rendered: false, parseHTML: () => null }
export const textContent: Attribute = {
  default: '',
  rendered: false,
  parseHTML: (el) => el.textContent ?? '',
}

type Field = {
  name?: string
  initial?: string | number | boolean | null
  decode?: (value: string) => unknown
  read?: (element: HTMLElement) => string | null
  encode?: (value: unknown) => unknown
}

export function fields(definitions: Record<string, string | Field>): Attributes {
  const result: Attributes = {}
  for (const [key, value] of Object.entries(definitions)) {
    const field = typeof value === 'string' ? { name: value } : value
    const name = field.name ?? 'data-' + key.replace(/[A-Z]/g, (l) => '-' + l.toLowerCase())
    const decode = field.decode ?? String
    result[key] = {
      default: field.initial ?? null,
      parseHTML: (el) => {
        const raw = field.read ? field.read(el) : el.getAttribute(name)
        return raw === null ? null : decode(raw)
      },
      renderHTML: (attrs) => {
        const raw: unknown = attrs[key]
        if (
          raw == null ||
          (typeof raw !== 'string' && typeof raw !== 'number' && typeof raw !== 'boolean')
        )
          return {}
        const out = field.encode ? field.encode(raw) : decode(String(raw))
        return out == null || out === '' ? {} : { [name]: out }
      },
    }
  }
  return result
}
export function positive(value: string) {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : null
}
export function dimension(value: string) {
  if (/^\d+(?:\.\d+)?%$/.test(value)) return Number.parseFloat(value) <= 100 ? value : null
  return positive(value)
}
export function color(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const normalized = value.trim()
  return /^(?:#[a-f\d]{3,8}|[a-z]+|(?:rgb|hsl)a?\([\d\s,.%/+-]+\)|var\(--[a-z\d_-]+\))$/i.test(
    normalized,
  )
    ? normalized
    : null
}
export function background(key: string, name: string): Attribute {
  return {
    default: null,
    parseHTML: (el) => color(el.getAttribute(name) || el.style.backgroundColor),
    renderHTML: (attrs) => {
      const c = color(attrs[key])
      return c
        ? {
            [name]: c,
            style: 'background-color: ' + c + (key === 'color' ? '; color: inherit' : ''),
          }
        : {}
    },
  }
}
