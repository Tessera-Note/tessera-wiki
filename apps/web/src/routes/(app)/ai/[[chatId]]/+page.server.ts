import { error } from '@sveltejs/kit';
import { ApiError } from '$lib/api/client';
import { chatInfo } from '$lib/features/ai/services/chat';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, fetch, request }) => {
  const cookie = request.headers.get('cookie');
  const headers = cookie ? { cookie } : undefined;

  try {
    const chat = params.chatId ? await chatInfo(params.chatId, fetch, headers) : null;
    return { chat };
  } catch (failure) {
    if (failure instanceof ApiError) {
      error(failure.status, { message: failure.message, code: failure.code });
    }
    throw failure;
  }
};

export const ssr = false;
