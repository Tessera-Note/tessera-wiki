import { get, post } from '$lib/api/client';

export type Favorite = {
  id: string;
  pageId: string;
  type: string;
  title: string | null;
  slugId: string;
  icon: string | null;
  spaceId: string;
  spaceSlug: string;
  spaceName: string | null;
  isBase?: boolean;
};

export function listFavorites(fetcher?: typeof fetch, headers?: Record<string, string>) {
  return get<Favorite[]>('/api/favorites', { fetcher, headers });
}

export function addFavorite(pageId: string, fetcher?: typeof fetch) {
  return post<{ status: string }>('/api/favorites/add', { pageId }, { fetcher });
}

export function removeFavorite(pageId: string, fetcher?: typeof fetch) {
  return post<{ status: string }>('/api/favorites/remove', { pageId }, { fetcher });
}

export type FavoriteSpace = {
  id: string;
  spaceId: string;
  type: string;
  name: string | null;
  slug: string;
};

export function favoritePageIds(fetcher?: typeof fetch, headers?: Record<string, string>) {
  return get<string[]>('/api/favorites/ids', { fetcher, headers });
}

export function listFavoriteSpaces(fetcher?: typeof fetch, headers?: Record<string, string>) {
  return get<FavoriteSpace[]>('/api/favorites/spaces', { fetcher, headers });
}

export function addFavoriteSpace(spaceId: string, fetcher?: typeof fetch) {
  return post<{ status: string }>('/api/favorites/add', { type: 'space', spaceId }, { fetcher });
}

export function removeFavoriteSpace(spaceId: string, fetcher?: typeof fetch) {
  return post<{ status: string }>('/api/favorites/remove', { type: 'space', spaceId }, { fetcher });
}

export type FavoriteTemplate = {
  id: string;
  templateId: string;
  type: string;
  title: string | null;
  icon: string | null;
  spaceId: string | null;
};

export function listFavoriteTemplates(fetcher?: typeof fetch, headers?: Record<string, string>) {
  return get<FavoriteTemplate[]>('/api/favorites/templates', { fetcher, headers });
}

export function addFavoriteTemplate(templateId: string, fetcher?: typeof fetch) {
  return post<{ status: string }>(
    '/api/favorites/add',
    { type: 'template', templateId },
    { fetcher }
  );
}

export function removeFavoriteTemplate(templateId: string, fetcher?: typeof fetch) {
  return post<{ status: string }>(
    '/api/favorites/remove',
    { type: 'template', templateId },
    { fetcher }
  );
}
