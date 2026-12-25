import { error } from '@sveltejs/kit';
import { ApiError } from '$lib/api/client';
import { groupInfo, groupMembers } from '$lib/features/group/services/groups';
import { listProviders } from '$lib/features/sso/services/providers';
import { listMembers } from '$lib/features/workspace/services/members';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, fetch, request }) => {
  const cookie = request.headers.get('cookie');
  const headers = cookie ? { cookie } : undefined;

  try {
    const [group, members, people, providers] = await Promise.all([
      groupInfo(params.groupId, fetch, headers),
      groupMembers({ groupId: params.groupId }, fetch, headers),
      listMembers(fetch, headers),
      listProviders(fetch, headers).catch(() => ({ items: [] }))
    ]);
    return {
      group,
      members: members.items,
      membersCursor: members.meta.nextCursor,
      people,
      providers: providers.items
    };
  } catch (failure) {
    if (failure instanceof ApiError) {
      error(failure.status, { message: failure.message, code: failure.code });
    }
    throw failure;
  }
};
