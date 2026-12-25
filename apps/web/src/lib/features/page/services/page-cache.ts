import { pageInfo, type PageBody } from './pages';

const FRESH_MS = 5 * 60 * 1000;

type Held = { at: number; answer: Promise<PageBody> };

const held = new Map<string, Held>();

export function pageOnce(pageId: string): Promise<PageBody> {
  const known = held.get(pageId);
  if (known && Date.now() - known.at < FRESH_MS) {
    return known.answer;
  }
  const answer = pageInfo(pageId);
  held.set(pageId, { at: Date.now(), answer });
  answer.catch(() => {});
  return answer;
}
