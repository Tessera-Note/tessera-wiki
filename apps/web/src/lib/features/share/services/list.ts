import { post } from '$lib/api/client';

export type ShareRow = {
  id: string;
  key: string;
  includeSubPages: boolean;
  searchIndexing: boolean;
  createdAt: string;
  pageId: string;
  pageTitle: string | null;
  pageSlugId: string;
  spaceSlug: string;
  spaceName: string | null;
  creatorName: string | null;
  creatorAvatarUrl: string | null;
};

export type SharePage = { items: ShareRow[]; meta: { nextCursor: string | null } };

export function listShares(
  values: { cursor?: string; limit?: number } = {},
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<SharePage>('/api/share/', values, { fetcher, headers });
}
