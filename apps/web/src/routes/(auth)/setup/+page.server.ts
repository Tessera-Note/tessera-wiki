import { redirect } from '@sveltejs/kit';
import { isEmptyInstance, publicWorkspace } from '$lib/features/auth/services/auth';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ fetch, request }) => {
  const cookie = request.headers.get('cookie');
  const ready = await publicWorkspace(fetch, cookie ? { cookie } : undefined).then(
    () => true,
    (error) => {
      if (isEmptyInstance(error)) return false;
      throw error;
    }
  );
  if (ready) redirect(302, '/login');
  return {};
};
