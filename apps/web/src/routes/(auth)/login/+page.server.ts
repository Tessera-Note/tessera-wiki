import { redirect } from '@sveltejs/kit';
import { isEmptyInstance, publicWorkspace } from '$lib/features/auth/services/auth';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, fetch, request }) => {
  if (locals.session) redirect(302, '/home');

  const cookie = request.headers.get('cookie');
  try {
    return { workspace: await publicWorkspace(fetch, cookie ? { cookie } : undefined) };
  } catch (error) {
    if (isEmptyInstance(error)) redirect(302, '/setup');
    return { workspace: null };
  }
};
