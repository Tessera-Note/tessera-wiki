import { error, redirect } from '@sveltejs/kit';
import { ApiError } from '$lib/api/client';
import { backlinksCount } from '$lib/features/page/services/backlinks';
import { listComments } from '$lib/features/page/services/comments';
import { listFavorites } from '$lib/features/page/services/favorites';
import { listVersions } from '$lib/features/page/services/history';
import { labelsOfPage } from '$lib/features/page/services/labels';
import { permissionInfo } from '$lib/features/page/services/permissions';
import { verificationInfo } from '$lib/features/verification/services/page';
import { breadcrumbs, pageInfo, watchStatus } from '$lib/features/page/services/pages';
import { shareForPage } from '$lib/features/share/services/share';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, fetch, request, parent }) => {
  const cookie = request.headers.get('cookie');
  const headers = cookie ? { cookie } : undefined;

  try {
    const page = await pageInfo(params.pageSlug, fetch, headers);

    if (page.isBase) redirect(307, `/base/${page.id}`);

    const [
      crumbs,
      comments,
      favorites,
      versions,
      labels,
      links,
      permission,
      share,
      verification,
      watching
    ] = await Promise.all([
      breadcrumbs(page.id, fetch, headers),
      listComments(page.id, fetch, headers),
      listFavorites(fetch, headers),
      listVersions(page.id, fetch, headers).catch(() => []),
      labelsOfPage(page.id, fetch, headers).catch(() => []),
      backlinksCount(page.id, fetch, headers).catch(() => ({ count: 0 })),
      permissionInfo(page.id, fetch, headers).catch(() => null),
      shareForPage(page.id, fetch, headers).catch(() => null),
      verificationInfo(page.id, fetch, headers).catch(() => null),
      watchStatus(page.id, fetch, headers).catch(() => ({ isWatching: false, isMuted: false }))
    ]);

    const { spaces } = await parent();
    return {
      page,
      crumbs,
      comments,
      versions,
      labels,
      backlinkCount: links.count,
      permission,
      share,
      verification,
      watching,
      spaces,
      space: spaces.find((one) => one.slug === params.spaceSlug),
      favorite: favorites.some((one) => one.pageId === page.id)
    };
  } catch (failure) {
    if (failure instanceof ApiError) {
      error(failure.status, { message: failure.message, code: failure.code });
    }
    throw failure;
  }
};
