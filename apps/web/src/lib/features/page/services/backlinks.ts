import { post } from '$lib/api/client';

export type Backlink = {
  id: string;
  slugId: string;
  title: string | null;
  icon: string | null;
  spaceId: string;
};

export function backlinksOf(
  pageId: string,
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<Backlink[]>('/api/pages/backlinks', { pageId }, { fetcher, headers });
}

export function backlinksCount(
  pageId: string,
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<{ count: number }>('/api/pages/backlinks-count', { pageId }, { fetcher, headers });
}
