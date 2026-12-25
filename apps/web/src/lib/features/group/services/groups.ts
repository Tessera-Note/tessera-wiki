import { get, post } from '$lib/api/client';

export type Group = {
  id: string;
  name: string;
  description: string | null;
  isDefault: boolean;
  directorySource: string | null;
  memberCount: number;
};

export type GroupMember = {
  id: string;
  name: string | null;
  email: string;
};

export type Paged<T> = { items: T[]; meta: { nextCursor: string | null } };

export function listGroups(
  values: { cursor?: string; limit?: number; q?: string } = {},
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  const query = new URLSearchParams();
  if (values.cursor) query.set('cursor', values.cursor);
  if (values.limit) query.set('limit', String(values.limit));
  if (values.q) query.set('q', values.q);
  const tail = query.toString();
  return get<Paged<Group>>(`/api/groups${tail ? `?${tail}` : ''}`, { fetcher, headers });
}

export function groupInfo(
  groupId: string,
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<Group>('/api/groups/info', { groupId }, { fetcher, headers });
}

export function groupMembers(
  values: { groupId: string; cursor?: string; limit?: number },
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<Paged<GroupMember>>('/api/groups/members', values, { fetcher, headers });
}

export function createGroup(
  name: string,
  description?: string,
  userIds?: string[],
  fetcher?: typeof fetch
) {
  return post<Group>('/api/groups/create', { name, description, userIds }, { fetcher });
}

export function attachDirectory(
  groupId: string,
  providerId: string,
  directoryKey?: string,
  fetcher?: typeof fetch
) {
  return post<Group>(
    '/api/groups/attach-directory',
    { groupId, providerId, directoryKey },
    { fetcher }
  );
}

export function detachDirectory(groupId: string, fetcher?: typeof fetch) {
  return post<Group>('/api/groups/detach-directory', { groupId }, { fetcher });
}

export function updateGroup(
  groupId: string,
  values: { name?: string; description?: string },
  fetcher?: typeof fetch
) {
  return post<Group>('/api/groups/update', { groupId, ...values }, { fetcher });
}

export function deleteGroup(groupId: string, fetcher?: typeof fetch) {
  return post<{ success: boolean }>('/api/groups/delete', { groupId }, { fetcher });
}

export function addGroupMembers(groupId: string, userIds: string[], fetcher?: typeof fetch) {
  return post<{ added: number }>('/api/groups/members/add', { groupId, userIds }, { fetcher });
}

export function removeGroupMember(groupId: string, userId: string, fetcher?: typeof fetch) {
  return post<{ success: boolean }>('/api/groups/members/remove', { groupId, userId }, { fetcher });
}
