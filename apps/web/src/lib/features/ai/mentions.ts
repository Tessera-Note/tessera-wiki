import { searchPages, type SearchHit } from '$lib/features/search/services/search';

export type Mentioned = { id: string; title: string };

export const DELAY = 300;

export const LIMIT = 6;

export function queryAt(text: string, caret: number): string | null {
  const before = text.slice(0, caret);
  const at = before.lastIndexOf('@');
  if (at < 0) return null;

  const previous = at > 0 ? before[at - 1] : ' ';
  if (previous.trim() !== '') return null;

  const query = before.slice(at + 1);
  if (/\s/.test(query)) return null;
  return query;
}

export function insert(
  text: string,
  caret: number,
  title: string
): { text: string; caret: number } {
  const before = text.slice(0, caret);
  const at = before.lastIndexOf('@');
  if (at < 0) return { text, caret };

  const inserted = `@${title} `;
  const made = text.slice(0, at) + inserted + text.slice(caret);
  return { text: made, caret: at + inserted.length };
}

export function present(text: string, chosen: Mentioned[]): Mentioned[] {
  const seen = new Set<string>();
  return chosen.filter((one) => {
    if (seen.has(one.id) || !text.includes(`@${one.title}`)) return false;
    seen.add(one.id);
    return true;
  });
}

export async function suggestions(query: string): Promise<SearchHit[]> {
  const found = await searchPages(query);
  return found.slice(0, LIMIT);
}
