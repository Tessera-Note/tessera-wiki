const kinds = ['default', 'info', 'note', 'success', 'warning', 'danger'] as const
export type CalloutType = (typeof kinds)[number]
export function getValidCalloutType(value?: string | null): CalloutType {
  return kinds.find((k) => k === value?.toLowerCase()) ?? 'info'
}
