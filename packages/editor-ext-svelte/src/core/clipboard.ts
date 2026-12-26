function copyByCommand(text: string) {
  const selection = document.getSelection()
  const ranges = Array.from({ length: selection?.rangeCount ?? 0 }, (_, i) =>
    selection!.getRangeAt(i).cloneRange(),
  )
  const focused = document.activeElement
  const field = document.createElement('textarea')
  field.value = text
  field.style.cssText = 'position: fixed; left: -9999px; top: 0'
  document.body.append(field)
  field.select()
  document.execCommand?.('copy')
  field.remove()
  if (focused instanceof HTMLElement) focused.focus({ preventScroll: true })
  selection?.removeAllRanges()
  for (const range of ranges) selection?.addRange(range)
}

export function copyText(text: string) {
  const modern = navigator.clipboard?.writeText(text)
  if (modern) modern.catch(() => copyByCommand(text))
  else copyByCommand(text)
}
