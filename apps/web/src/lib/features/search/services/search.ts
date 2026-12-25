import { post } from '$lib/api/client';

export type SearchHit = {
  id: string;
  slugId: string;
  title: string | null;
  spaceId: string;
  highlight: string | null;
  rank: number;
};

export function searchPages(
  query: string,
  spaceId?: string | null,
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<SearchHit[]>(
    '/api/search',
    { query, spaceId: spaceId || undefined },
    { fetcher, headers }
  );
}

export type AttachmentHit = {
  id: string;
  fileName: string;
  pageId: string | null;
  spaceId: string;
  highlight: string | null;
  rank: number;
};

export function indexAttachments(fetcher?: typeof fetch) {
  return post<{ processed: number }>('/api/search-attachments/indexing', {}, { fetcher });
}

export function searchAttachments(query: string, spaceId?: string | null, fetcher?: typeof fetch) {
  return post<AttachmentHit[]>(
    '/api/search-attachments',
    { query, spaceId: spaceId || undefined },
    { fetcher }
  );
}
