import { post } from '$lib/api/client';

export type VerificationRow = {
  id: string;
  pageId: string;
  type: string;
  verifiers: { userId: string; name: string | null; email: string; isPrimary: boolean }[];
  status: string;
  mode: string;
  expiresAt: string | null;
  verifiedAt: string | null;
  createdAt: string;
  pageTitle: string | null;
  pageSlugId: string;
  pageIcon: string | null;
  spaceName: string | null;
  spaceSlug: string;
};

export const VERIFICATION_STATUSES = [
  { value: 'pending', label: 'Pending' },
  { value: 'pending_approval', label: 'In approval' },
  { value: 'verified', label: 'Verified' },
  { value: 'rejected', label: 'Approval rejected' },
  { value: 'expiring', label: 'Expiring' },
  { value: 'expired', label: 'Expired' },
  { value: 'obsolete', label: 'Obsolete' }
] as const;

export const VERIFICATION_TYPES = [
  { value: 'expiring', label: 'Recurring verification' },
  { value: 'qms', label: 'Approval workflow' }
] as const;

export type VerificationPage = {
  items: VerificationRow[];
  meta: { nextCursor: string | null };
};

export function listVerifications(
  values: {
    spaceId?: string;
    status?: string;
    query?: string;
    verifierId?: string;
    type?: string;
    cursor?: string;
    limit?: number;
  } = {},
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<VerificationPage>('/api/pages/verifications', values, { fetcher, headers });
}
