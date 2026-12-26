export type BlockLabels = { toggle: string; copyLink: string; copied: string }
export const blockLabels: BlockLabels = {
  toggle: 'Toggle details',
  copyLink: 'Copy link',
  copied: 'Copied',
}
export function setBlockLabels(labels: BlockLabels) {
  Object.assign(blockLabels, labels)
}
