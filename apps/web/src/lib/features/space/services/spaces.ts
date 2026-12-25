import { get, post } from '$lib/api/client';

export type Space = {
  id: string;
  name: string | null;
  slug: string;
  description: string | null;
  role: string | null;
  logo?: string | null;
  disablePublicSharing?: boolean;
  allowViewerComments?: boolean;
};

export function listSpaces(fetcher?: typeof fetch, headers?: Record<string, string>) {
  return get<Space[]>('/api/spaces', { fetcher, headers });
}

export function getSpace(slug: string, fetcher?: typeof fetch, headers?: Record<string, string>) {
  return get<Space>(`/api/spaces/${encodeURIComponent(slug)}`, { fetcher, headers });
}

export function personalSpace(fetcher?: typeof fetch, headers?: Record<string, string>) {
  return post<Space | null>('/api/personal-space/info', {}, { fetcher, headers });
}

export function createPersonalSpace(name?: string, fetcher?: typeof fetch) {
  return post<Space>('/api/personal-space/create', { name }, { fetcher });
}

export type SpaceMember = { id: string; name: string | null; email: string };

export function spaceMembers(
  spaceId: string,
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<SpaceMember[]>('/api/spaces/members', { spaceId }, { fetcher, headers });
}

export const SPACE_ROLES = [
  { value: 'admin', label: 'Full access' },
  { value: 'writer', label: 'Can edit' },
  { value: 'reader', label: 'Can view' }
] as const;

export type SpaceMemberRow = {
  id: string;
  role: string;
  userId: string | null;
  groupId: string | null;
  name: string | null;
  email: string | null;
  type: 'user' | 'group';
};

export function createSpace(
  values: { name: string; description?: string; slug?: string },
  fetcher?: typeof fetch
) {
  return post<Space>('/api/spaces/create', values, { fetcher });
}

export function updateSpace(
  values: {
    spaceId: string;
    name?: string;
    description?: string;
    slug?: string;
    disablePublicSharing?: boolean;
    allowViewerComments?: boolean;
  },
  fetcher?: typeof fetch
) {
  return post<Space>('/api/spaces/update', values, { fetcher });
}

export function deleteSpace(spaceId: string, fetcher?: typeof fetch) {
  return post<{ success: boolean }>('/api/spaces/delete', { spaceId }, { fetcher });
}

export function spaceMemberList(
  spaceId: string,
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<SpaceMemberRow[]>('/api/spaces/members/list', { spaceId }, { fetcher, headers });
}

export function addSpaceMembers(
  values: { spaceId: string; role: string; userIds?: string[]; groupIds?: string[] },
  fetcher?: typeof fetch
) {
  return post<{ added: number }>('/api/spaces/members/add', values, { fetcher });
}

export function removeSpaceMember(
  values: { spaceId: string; userId?: string; groupId?: string },
  fetcher?: typeof fetch
) {
  return post<{ success: boolean }>('/api/spaces/members/remove', values, { fetcher });
}

export function changeSpaceMemberRole(
  values: { spaceId: string; role: string; userId?: string; groupId?: string },
  fetcher?: typeof fetch
) {
  return post<{ success: boolean }>('/api/spaces/members/change-role', values, { fetcher });
}

export type SpaceWatchStatus = { isWatching: boolean };

export function watchSpace(spaceId: string, fetcher?: typeof fetch) {
  return post<SpaceWatchStatus>('/api/spaces/watch', { spaceId }, { fetcher });
}

export function unwatchSpace(spaceId: string, fetcher?: typeof fetch) {
  return post<SpaceWatchStatus>('/api/spaces/unwatch', { spaceId }, { fetcher });
}

export function spaceWatchStatus(
  spaceId: string,
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<SpaceWatchStatus>('/api/spaces/watch-status', { spaceId }, { fetcher, headers });
}

export type Suggestion = { users: SpaceMember[]; groups: { id: string; name: string }[] };

export function suggest(
  query: string,
  options: { includeUsers?: boolean; includeGroups?: boolean } = {},
  fetcher?: typeof fetch
) {
  return post<Suggestion>(
    '/api/search/suggest',
    {
      query,
      includeUsers: options.includeUsers ?? true,
      includeGroups: options.includeGroups ?? false
    },
    { fetcher }
  );
}
