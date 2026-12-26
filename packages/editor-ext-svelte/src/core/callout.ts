const TYPES = ['info', 'default', 'note', 'success', 'warning', 'danger'] as const
export type CalloutType = (typeof TYPES)[number]

export function calloutType(value: unknown): CalloutType {
  const name = String(value).toLowerCase()
  return TYPES.find((type) => type === name) ?? 'info'
}
