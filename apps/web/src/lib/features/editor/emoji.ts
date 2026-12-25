import type { EmojiRow } from './emoji-data';

const LIMIT = 8;

const STORAGE_KEY = 'tessera.emoji.frequent';
const REMEMBER = 24;

let loaded: readonly EmojiRow[] | null = null;

export async function emojiSet(): Promise<readonly EmojiRow[]> {
  if (!loaded) {
    loaded = (await import('./emoji-data')).EMOJI;
  }
  return loaded;
}

function readFrequent(): Record<string, number> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (!parsed || typeof parsed !== 'object') return {};
    const counts: Record<string, number> = {};
    for (const [id, times] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof times === 'number' && Number.isFinite(times)) counts[id] = times;
    }
    return counts;
  } catch {
    return {};
  }
}

export function rememberEmoji(id: string): void {
  if (typeof localStorage === 'undefined') return;
  const counts = readFrequent();
  counts[id] = (counts[id] ?? 0) + 1;

  const kept = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, REMEMBER);

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(kept)));
  } catch {}
}

export function findEmoji(
  query: string,
  set: readonly EmojiRow[],
  frequent: Record<string, number> = readFrequent()
): EmojiRow[] {
  const search = query.toLowerCase().trim();
  if (!search) {
    return set
      .filter((row) => frequent[row[1]])
      .sort((a, b) => (frequent[b[1]] ?? 0) - (frequent[a[1]] ?? 0))
      .slice(0, LIMIT);
  }

  const found = set.filter((row) => row[2].includes(search));
  found.sort((a, b) => {
    const rank = starts(a, search) - starts(b, search);
    if (rank !== 0) return rank;
    return (frequent[b[1]] ?? 0) - (frequent[a[1]] ?? 0);
  });
  return found.slice(0, LIMIT);
}

function starts(row: EmojiRow, search: string): number {
  return row[1].startsWith(search) ? 0 : 1;
}
