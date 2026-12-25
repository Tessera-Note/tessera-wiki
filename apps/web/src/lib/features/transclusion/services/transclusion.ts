import { post } from '$lib/api/client';

export type ReferenceKey = { sourcePageId: string; transclusionId: string };

export type LookupItem = ReferenceKey & {
  content?: unknown;
  sourceUpdatedAt?: string;
  status?: 'no_access' | 'not_found';
};

export type ReferencePlace = {
  id: string;
  slugId: string;
  title: string | null;
  icon: string | null;
  spaceId: string;
  spaceSlug: string | null;
};

export function lookupTransclusions(references: ReferenceKey[], fetcher?: typeof fetch) {
  return post<{ items: LookupItem[] }>(
    '/api/pages/transclusion/lookup',
    { references },
    { fetcher }
  );
}

export function lookupSharedTransclusions(
  key: string,
  references: ReferenceKey[],
  fetcher?: typeof fetch
) {
  return post<{ items: LookupItem[] }>(
    '/api/share/transclusion/lookup',
    { key, references },
    { fetcher }
  );
}

export function transclusionReferences(reference: ReferenceKey, fetcher?: typeof fetch) {
  return post<{ source: ReferencePlace | null; references: ReferencePlace[] }>(
    '/api/pages/transclusion/references',
    reference,
    { fetcher }
  );
}

export function unsyncReference(
  values: ReferenceKey & { referencePageId: string },
  fetcher?: typeof fetch
) {
  return post<{ content: unknown }>('/api/pages/transclusion/unsync-reference', values, {
    fetcher
  });
}
