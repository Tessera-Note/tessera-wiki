import { get, post } from '$lib/api/client';

export type Member = {
  id: string;
  name: string | null;
  email: string;
  role: string | null;
  avatarUrl: string | null;
  deactivatedAt: string | null;
};

export type Invitation = {
  id: string;
  email: string | null;
  role: string;
  createdAt: string;
};

export const WORKSPACE_ROLES = ['owner', 'admin', 'member'] as const;

export function listMembers(fetcher?: typeof fetch, headers?: Record<string, string>) {
  return get<Member[]>('/api/workspace/members', { fetcher, headers });
}

export function listInvitations(fetcher?: typeof fetch, headers?: Record<string, string>) {
  return get<{ items: Invitation[]; meta: { nextCursor: string | null } }>(
    '/api/workspace/invites',
    { fetcher, headers }
  );
}

export function changeRole(userId: string, role: string, fetcher?: typeof fetch) {
  return post<Member>('/api/workspace/members/change-role', { userId, role }, { fetcher });
}

export function setActive(userId: string, active: boolean, fetcher?: typeof fetch) {
  const path = active ? 'activate' : 'deactivate';
  return post<Member>(`/api/workspace/members/${path}`, { userId }, { fetcher });
}

export function deleteMember(userId: string, fetcher?: typeof fetch) {
  return post<{ success: boolean }>('/api/workspace/members/delete', { userId }, { fetcher });
}

export function invite(emails: string[], role: string, fetcher?: typeof fetch) {
  return post<Invitation[]>('/api/workspace/invites', { emails, role }, { fetcher });
}

export function revokeInvitation(invitationId: string, fetcher?: typeof fetch) {
  return post<{ status: string }>('/api/workspace/invites/revoke', { invitationId }, { fetcher });
}

export function resendInvitation(invitationId: string, fetcher?: typeof fetch) {
  return post<{ status: string }>('/api/workspace/invites/resend', { invitationId }, { fetcher });
}

export function invitationLink(invitationId: string, fetcher?: typeof fetch) {
  return post<{ inviteLink: string }>('/api/workspace/invites/link', { invitationId }, { fetcher });
}
