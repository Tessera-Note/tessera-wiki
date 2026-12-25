import { error } from '@sveltejs/kit';
import { ApiError } from '$lib/api/client';
import { getSpace, spaceWatchStatus } from '$lib/features/space/services/spaces';
import { listFavorites, type Favorite } from '$lib/features/page/services/favorites';
import { pagesCreatedBy, recentPages, type PageListing } from '$lib/features/page/services/pages';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, fetch, request }) => {
  const cookie = request.headers.get('cookie');
  const headers = cookie ? { cookie } : undefined;

  try {
    const space = await getSpace(params.spaceSlug, fetch, headers);
    const watching = await spaceWatchStatus(space.id, fetch, headers).catch(() => ({
      isWatching: false
    }));

    const [recent, favorites, mine] = await Promise.all([
      recentPages(space.id, fetch, headers).catch((): PageListing[] => []),
      listFavorites(fetch, headers).catch((): Favorite[] => []),
      pagesCreatedBy(null, space.id, fetch, headers).catch((): PageListing[] => [])
    ]);

    return { space, watching, recent, favorites, mine };
  } catch (failure) {
    if (failure instanceof ApiError) {
      error(failure.status, { message: failure.message, code: failure.code });
    }
    throw failure;
  }
};
