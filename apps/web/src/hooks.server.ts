import type { Handle } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { setServerApiBase } from '$lib/api/base';
import { readSession } from '$lib/api/session';
import { localeDirection, normalizeLocale } from '$lib/i18n';

setServerApiBase(env.API_INTERNAL_URL || 'http://tessera-v2-api:3000');

export const handle: Handle = async ({ event, resolve }) => {
  const cookie = event.request.headers.get('cookie');
  event.locals.session = await readSession(event.fetch, cookie ? { cookie } : undefined);

  const locale = normalizeLocale(
    event.locals.session?.user.locale ?? event.url.searchParams.get('locale')
  );
  return resolve(event, {
    transformPageChunk: ({ html }) =>
      html.replace('%tessera.lang%', locale).replace('%tessera.dir%', localeDirection(locale))
  });
};
