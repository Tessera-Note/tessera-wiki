import type { ComponentType } from 'svelte';

export type SuggestItem = {
  key: string;
  label: string;
  hint?: string;
  icon?: ComponentType;
  glyph?: string;
};

type Resolved = {
  parent: {
    type: { name: string; spec?: { code?: boolean } };
    textBetween: (from: number, to: number, blockSeparator?: string, leafText?: string) => string;
  };
  parentOffset: number;
};

export type SuggestState = {
  selection: { empty: boolean; from: number; $from: Resolved };
};

export type Trigger = {
  char: string;
  query: string;
  from: number;
  to: number;
};

export type TriggerRule = {
  char: string;
  minQuery: number;
  maxQuery?: number;
  spaces?: boolean;
};

export const SLASH: TriggerRule = { char: '/', minQuery: 0, spaces: true };
export const MENTION: TriggerRule = { char: '@', minQuery: 0 };
export const EMOJI: TriggerRule = { char: ':', minQuery: 2 };

const LEAF = '￼';

const DEFAULT_MAX_QUERY = 40;

export function readTrigger(state: SuggestState, rules: readonly TriggerRule[]): Trigger | null {
  const { selection } = state;
  if (!selection.empty) return null;

  const $from = selection.$from;
  if ($from.parent.type.spec?.code || $from.parent.type.name === 'codeBlock') return null;

  const before = $from.parent.textBetween(0, $from.parentOffset, undefined, LEAF);

  let best: Trigger | null = null;
  let bestAt = -1;

  for (const rule of rules) {
    const at = before.lastIndexOf(rule.char);
    if (at < 0) continue;

    const preceding = at === 0 ? '' : before[at - 1];
    if (preceding && !/\s/.test(preceding)) continue;

    const query = before.slice(at + rule.char.length);
    if (query.length < rule.minQuery) continue;
    if (query.length > (rule.maxQuery ?? DEFAULT_MAX_QUERY)) continue;
    if ((rule.spaces ? /^\s/ : /\s/).test(query)) continue;
    if (query.includes(LEAF)) continue;

    if (at <= bestAt) continue;
    bestAt = at;
    best = {
      char: rule.char,
      query,
      from: selection.from - (before.length - at),
      to: selection.from
    };
  }

  return best;
}

export function fuzzyMatch(query: string, target: string): boolean {
  const lower = target.toLowerCase();
  let at = 0;
  for (const char of lower) {
    if (query[at] === char) at += 1;
    if (at === query.length) return true;
  }
  return at === query.length;
}

export function moveSelection(current: number, total: number, step: number): number {
  if (total <= 0) return 0;
  return (current + step + total) % total;
}
