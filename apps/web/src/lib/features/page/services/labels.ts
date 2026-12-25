import { post } from '$lib/api/client';

export type Label = { id: string; name: string };

export type Paged<T> = { items: T[]; meta: { nextCursor: string | null } };

export function labelsOfPage(
  pageId: string,
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<Label[]>('/api/labels/for-page', { pageId }, { fetcher, headers });
}

export function detachLabel(pageId: string, labelId: string, fetcher?: typeof fetch) {
  return post<{ status: string }>('/api/labels/detach', { pageId, labelId }, { fetcher });
}

export function attachLabels(pageId: string, names: string[], fetcher?: typeof fetch) {
  return post<Label[]>('/api/labels/attach', { pageId, names }, { fetcher });
}

export type LabelledPage = {
  id: string;
  slugId: string;
  title: string | null;
  icon: string | null;
  spaceSlug: string;
  spaceName: string | null;
};

export function pagesWithLabel(
  values: { name: string; cursor?: string; limit?: number },
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<Paged<LabelledPage>>('/api/labels/pages', values, { fetcher, headers });
}
