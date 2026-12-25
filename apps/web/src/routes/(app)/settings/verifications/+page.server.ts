import { error } from '@sveltejs/kit';
import { ApiError } from '$lib/api/client';
import { listVerifications } from '$lib/features/verification/services/verifications';
import { listMembers } from '$lib/features/workspace/services/members';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, fetch, request }) => {
  const cookie = request.headers.get('cookie');
  const headers = cookie ? { cookie } : undefined;
  const status = url.searchParams.get('status') ?? undefined;
  const spaceId = url.searchParams.get('spaceId') ?? undefined;
  const query = url.searchParams.get('q') ?? undefined;
  const verifierId = url.searchParams.get('verifierId') ?? undefined;
  const type = url.searchParams.get('type') ?? undefined;

  try {
    const [page, members] = await Promise.all([
      listVerifications({ status, spaceId, query, verifierId, type }, fetch, headers),
      listMembers(fetch, headers).catch(() => [])
    ]);
    return {
      status,
      spaceId,
      query,
      verifierId,
      type,
      rows: page.items,
      nextCursor: page.meta.nextCursor,
      members
    };
  } catch (failure) {
    if (failure instanceof ApiError) {
      error(failure.status, { message: failure.message, code: failure.code });
    }
    throw failure;
  }
};
