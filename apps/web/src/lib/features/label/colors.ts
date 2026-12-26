export type LabelColor = { bg: string; fg: string; dot: string };

const TONES = [
  [216, 20],
  [219, 80],
  [147, 58],
  [39, 80],
  [0, 62],
  [258, 60],
  [330, 62],
  [175, 55]
] as const;

const LIGHTNESS = { light: [94, 28, 50], dark: [19, 80, 60] } as const;

function numberOf(name: string): number {
  let number = 0;
  for (let at = 0; at < name.length; at++)
    number = (Math.imul(number, 31) + name.charCodeAt(at)) | 0;
  number = Math.imul(number ^ (number >>> 16), 0x85ebca6b);
  number = Math.imul(number ^ (number >>> 13), 0xc2b2ae35);
  return (number ^ (number >>> 16)) >>> 0;
}

export function labelColor(name: string, scheme: 'light' | 'dark' = 'light'): LabelColor {
  const [hue, saturation] = TONES[numberOf(name) % TONES.length];
  const [bg, fg, dot] = LIGHTNESS[scheme].map((light) => `hsl(${hue} ${saturation}% ${light}%)`);
  return { bg, fg, dot };
}
