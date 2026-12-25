import { error } from '@sveltejs/kit';
import { ApiError } from '$lib/api/client';
import { baseInfo, baseRows } from '$lib/features/base/services/bases';
import { spaceMembers } from '$lib/features/space/services/spaces';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, fetch, request, parent }) => {
  const cookie = request.headers.get('cookie');
  const headers = cookie ? { cookie } : undefined;

  try {
    const [base, rows] = await Promise.all([
      baseInfo(params.baseId, fetch, headers),
      baseRows(params.baseId, undefined, fetch, headers)
    ]);

    const members = await spaceMembers(base.spaceId, fetch, headers).catch(() => []);

    const { spaces } = await parent();
    return {
      base,
      rows,
      members,
      space: spaces.find((one) => one.id === base.spaceId) ?? null
    };
  } catch (failure) {
    if (failure instanceof ApiError) {
      error(failure.status, { message: failure.message, code: failure.code });
    }
    throw failure;
  }
};
