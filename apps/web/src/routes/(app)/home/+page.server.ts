import { pagesCreatedBy, recentPages, type PageListing } from '$lib/features/page/services/pages';
import { listFavorites, type Favorite } from '$lib/features/page/services/favorites';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ fetch, request }) => {
  const cookie = request.headers.get('cookie');
  const headers = cookie ? { cookie } : undefined;

  const [recent, favorites, mine] = await Promise.all([
    recentPages(null, fetch, headers).catch((): PageListing[] => []),
    listFavorites(fetch, headers).catch((): Favorite[] => []),
    pagesCreatedBy(null, null, fetch, headers).catch((): PageListing[] => [])
  ]);

  return { recent, favorites, mine };
};
