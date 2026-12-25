import type { Handle } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { setServerApiBase } from '$lib/api/base';
import { readSession } from '$lib/api/session';

setServerApiBase(env.API_INTERNAL_URL || 'http://tessera-v2-api:3000');

export const handle: Handle = async ({ event, resolve }) => {
  const cookie = event.request.headers.get('cookie');
  event.locals.session = await readSession(event.fetch, cookie ? { cookie } : undefined);
  return resolve(event);
};
