import { fillKeys, keyBetween } from './order-key';

export type Sibling = { id: string; position?: string | null };

export type Placement = {
  prepare: { id: string; position: string }[];
  position: string;
};

export function placeBetween(siblings: readonly Sibling[], index: number): Placement {
  const needs = fillKeys(siblings.map((one) => one.position));
  const prepare = needs.map((one) => ({ id: siblings[one.index].id, position: one.key }));

  const keys = siblings.map((one) => one.position ?? null);
  for (const one of needs) keys[one.index] = one.key;

  const at = Math.max(0, Math.min(index, keys.length));
  return {
    prepare,
    position: keyBetween(at === 0 ? null : keys[at - 1], at === keys.length ? null : keys[at])
  };
}
