import { redirect } from '@sveltejs/kit';
import { listChats } from '$lib/features/ai/services/chat';
import { unreadCount } from '$lib/features/notification/services/notifications';
import { listFavoriteSpaces } from '$lib/features/page/services/favorites';
import { listSpaces } from '$lib/features/space/services/spaces';
import { isLocked, licenseStatus } from '$lib/features/workspace/services/license';
import { version as currentVersion } from '$lib/features/workspace/services/settings';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, fetch, request, url }) => {
  if (!locals.session) {
    redirect(302, `/login?redirect=${encodeURIComponent(url.pathname)}`);
  }

  const cookie = request.headers.get('cookie');
  const headers = cookie ? { cookie } : undefined;

  const license = await licenseStatus(fetch, headers).catch(() => null);
  if (isLocked(license)) {
    if (url.pathname !== '/settings/license') redirect(302, '/settings/license');
    return {
      session: locals.session,
      license,
      spaces: [],
      unread: 0,
      chats: { items: [], nextCursor: null },
      favoriteSpaces: [],
      version: null
    };
  }

  const wantsChats = url.pathname.startsWith('/ai');
  const wantsVersion = url.pathname.startsWith('/settings');

  const [spaces, unread, chats, favoriteSpaces, version] = await Promise.all([
    listSpaces(fetch, headers),
    unreadCount(fetch, headers).catch(() => ({ count: 0 })),
    wantsChats
      ? listChats(undefined, fetch, headers).catch(() => ({ items: [], nextCursor: null }))
      : Promise.resolve({ items: [], nextCursor: null }),
    listFavoriteSpaces(fetch, headers).catch(() => []),
    wantsVersion ? currentVersion(fetch, headers).catch(() => null) : Promise.resolve(null)
  ]);
  return {
    session: locals.session,
    license,
    spaces,
    unread: unread.count,
    chats,
    favoriteSpaces,
    version
  };
};
