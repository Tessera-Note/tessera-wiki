import { mediaUrl } from '../core/url.js'
export type MediaErrorLabels = { missing: string; forbidden: string; failed: string }
let defaults: MediaErrorLabels = {
  missing: 'File not found.',
  forbidden: 'Access to this file is restricted.',
  failed: 'Unable to load this file.',
}
export function setMediaErrorLabels(labels: MediaErrorLabels) {
  defaults = { ...labels }
}
export function mediaErrorMessage(code?: number) {
  if (code === 404 || code === 410) return defaults.missing
  if (code === 403 || code === 401) return defaults.forbidden
  return defaults.failed
}
export async function resolveMediaErrorStatus(
  src: string,
  signal?: AbortSignal,
): Promise<number | undefined> {
  try {
    const url = mediaUrl(src)
    if (!url || typeof fetch !== 'function') return
    const response = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      credentials: 'same-origin',
      signal,
    })
    void response.body?.cancel().catch(() => {})
    return response.status
  } catch {
    return
  }
}
