import { error } from '@sveltejs/kit';
import { ApiError } from '$lib/api/client';
import { renderData } from '$lib/features/page/services/pdf';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, fetch }) => {
  const token = url.searchParams.get('token');
  if (!token) {
    error(401, {
      message: 'Render token required',
      code: 'error.pdf_export.invalid_or_expired_render_token'
    });
  }

  try {
    const answer = await renderData(token, fetch);
    return { pages: answer.pages, totalPages: answer.totalPages ?? answer.pages.length };
  } catch (failure) {
    if (failure instanceof ApiError) {
      error(failure.status, { message: failure.message, code: failure.code });
    }
    throw failure;
  }
};
