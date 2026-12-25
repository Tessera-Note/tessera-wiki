import { post } from '$lib/api/client';

export type PageSummary = {
  id: string;
  slugId: string;
  title: string | null;
  icon: string | null;
  parentPageId: string | null;
  spaceId: string;
  position?: string | null;
  hasChildren?: boolean;
  isBase?: boolean;
  canEdit?: boolean;
  restricted?: boolean;
};

export type PageBody = PageSummary & {
  content: unknown;
  canEdit?: boolean;
  restricted?: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type Crumb = { id: string; slugId: string; title: string | null; icon: string | null };

export function pageTree(
  spaceId: string,
  parentPageId: string | null,
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<PageSummary[]>('/api/pages/tree', { spaceId, parentPageId }, { fetcher, headers });
}

export function pageInfo(pageId: string, fetcher?: typeof fetch, headers?: Record<string, string>) {
  return post<PageBody>('/api/pages/info', { pageId }, { fetcher, headers });
}

export function breadcrumbs(
  pageId: string,
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<Crumb[]>('/api/pages/breadcrumbs', { pageId }, { fetcher, headers });
}

export function createPage(
  values: { spaceId: string; title?: string; parentPageId?: string | null },
  fetcher?: typeof fetch
) {
  return post<{ id: string; slugId: string; title: string | null }>('/api/pages/create', values, {
    fetcher
  });
}

export function updatePage(
  values: {
    pageId: string;
    title?: string;
    icon?: string;
    expectedTitle?: string;
  },
  fetcher?: typeof fetch
) {
  return post<PageBody>('/api/pages/update', values, { fetcher });
}

export function deletePage(pageId: string, permanently = false, fetcher?: typeof fetch) {
  return post<{ status: string }>(
    '/api/pages/delete',
    { pageId, permanentlyDelete: permanently },
    { fetcher }
  );
}

export function movePage(
  values: { pageId: string; position?: string; parentPageId?: string | null; detach?: boolean },
  fetcher?: typeof fetch
) {
  return post<{ id: string; position: string | null; parentPageId: string | null }>(
    '/api/pages/move',
    values,
    { fetcher }
  );
}

export function movePageToSpace(pageId: string, spaceId: string, fetcher?: typeof fetch) {
  return post<{ id: string; spaceId: string }>(
    '/api/pages/move-to-space',
    { pageId, spaceId },
    { fetcher }
  );
}

export function duplicatePage(pageId: string, spaceId?: string, fetcher?: typeof fetch) {
  return post<{ id: string; slugId: string; title: string | null }>(
    '/api/pages/duplicate',
    { pageId, spaceId },
    { fetcher }
  );
}

export type WatchStatus = { isWatching: boolean; isMuted: boolean };

export function watchPage(pageId: string, fetcher?: typeof fetch) {
  return post<WatchStatus>('/api/pages/watch', { pageId }, { fetcher });
}

export function unwatchPage(pageId: string, fetcher?: typeof fetch) {
  return post<WatchStatus>('/api/pages/unwatch', { pageId }, { fetcher });
}

export function watchStatus(
  pageId: string,
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<WatchStatus>('/api/pages/watch-status', { pageId }, { fetcher, headers });
}

export type TrashedPage = PageSummary & { deletedAt: string; deletedById: string | null };

export function trashedPages(
  spaceId: string,
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<TrashedPage[]>('/api/pages/trash', { spaceId }, { fetcher, headers });
}

export function restorePage(pageId: string, fetcher?: typeof fetch) {
  return post<{ status: string }>('/api/pages/restore', { pageId }, { fetcher });
}

export type PageListing = {
  id: string;
  slugId: string;
  title: string | null;
  icon: string | null;
  spaceId: string;
  spaceSlug: string;
  spaceName: string | null;
  updatedAt: string | null;
  createdAt: string | null;
  isBase?: boolean;
};

export function recentPages(
  spaceId?: string | null,
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<PageListing[]>(
    '/api/pages/recent',
    { spaceId: spaceId || undefined },
    { fetcher, headers }
  );
}

export function pagesCreatedBy(
  userId?: string | null,
  spaceId?: string | null,
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<PageListing[]>(
    '/api/pages/created-by-user',
    { userId: userId || undefined, spaceId: spaceId || undefined },
    { fetcher, headers }
  );
}
