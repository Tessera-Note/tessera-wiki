import { error } from '@sveltejs/kit';
import { ApiError } from '$lib/api/client';
import { openShared, sharedTree } from '$lib/features/share/services/share';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, url, fetch, request }) => {
  const cookie = request.headers.get('cookie');
  const headers = cookie ? { cookie } : undefined;

  const inner = url.searchParams.get('p') ?? undefined;

  try {
    const page = await openShared(params.key, inner, fetch, headers);
    const tree = await sharedTree(params.key, fetch, headers).catch(() => null);
    return { key: params.key, page, tree };
  } catch (failure) {
    if (failure instanceof ApiError) {
      error(failure.status, { message: failure.message, code: failure.code });
    }
    throw failure;
  }
};
