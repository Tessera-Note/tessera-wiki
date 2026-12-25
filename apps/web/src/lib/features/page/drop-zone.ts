export type DropZone = 'before' | 'inside' | 'after';

const EDGE = 0.3;

export function zoneAt(offsetY: number, height: number): DropZone {
  if (height <= 0) return 'inside';
  const share = offsetY / height;
  if (share < EDGE) return 'before';
  if (share > 1 - EDGE) return 'after';
  return 'inside';
}
