export type Swatch = { name: string; color: string };

const PAIRS = [
  ['Default', '', ''],
  ['Blue', '#2563EB', '#98d8f2'],
  ['Green', '#008A00', '#7edb6c'],
  ['Purple', '#9333EA', '#e0d6ed'],
  ['Red', '#E00000', '#ffc6c2'],
  ['Yellow', '#EAB308', '#faf594'],
  ['Orange', '#FFA500', '#f5c8a9'],
  ['Pink', '#BA4081', '#f5cfe0'],
  ['Gray', '#A8A29E', '#dfdfd7'],
  ['Brown', '#92400E', '#d7c4b7']
] as const;

export const TEXT_COLORS: readonly Swatch[] = PAIRS.map(([name, color]) => ({ name, color }));
export const HIGHLIGHT_COLORS: readonly Swatch[] = PAIRS.map(([name, , color]) => ({
  name,
  color
}));
