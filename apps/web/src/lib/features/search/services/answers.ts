import { apiBase } from '$lib/api/base';
import { ApiError } from '$lib/api/client';
import { readData } from '$lib/features/ai/services/frames';
import { locale } from '$lib/stores/i18n.svelte';

export type AnswerSource = {
  pageId: string;
  title: string | null;
  slugId: string;
  spaceSlug: string;
  excerpt: string | null;
};

export type AnswerFrame = { sources: AnswerSource[] } | { content: string } | { error: string };

export async function* askWiki(
  query: string,
  spaceId?: string | null,
  signal?: AbortSignal
): AsyncGenerator<AnswerFrame> {
  const response = await fetch(`${apiBase()}/api/ai/answers`, {
    method: 'POST',
    credentials: 'include',
    signal,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, spaceId: spaceId || undefined, locale: locale.current })
  });

  if (!response.ok || !response.body) {
    const body = await response.text();
    let code = 'error.common.unknown';
    let message = '';
    try {
      const parsed = JSON.parse(body) as { code?: string; message?: string };
      code = parsed.code ?? code;
      message = parsed.message ?? '';
    } catch {}
    throw new ApiError(response.status, code, message, {});
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  async function* chunks(): AsyncGenerator<string> {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return;
      if (value) yield value;
    }
  }

  for await (const payload of readData(chunks())) {
    const frame = parse(payload);
    if (frame) yield frame;
  }
}

function parse(payload: string): AnswerFrame | null {
  try {
    return JSON.parse(payload) as AnswerFrame;
  } catch {
    return null;
  }
}
