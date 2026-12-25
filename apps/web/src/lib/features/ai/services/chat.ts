import { apiBase } from '$lib/api/base';
import { ApiError, post } from '$lib/api/client';
import { readFrames, type Frame } from '$lib/features/ai/services/frames';
import { locale } from '$lib/stores/i18n.svelte';

export type { Frame };

export type Chat = {
  id: string;
  title: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

export type ChatMessage = {
  id: string;
  role: string;
  content: string;
  toolCalls: unknown;
  metadata: unknown;
  createdAt: string | null;
};

export type ChatBody = Chat & { messages: ChatMessage[] };

function withLocale<T extends object>(values: T): T & { locale: string } {
  return { ...values, locale: locale.current };
}

export function createChat(title?: string, fetcher?: typeof fetch) {
  return post<Chat>('/api/ai/chats/create', { title }, { fetcher });
}

export function listChats(
  cursor?: string,
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<{ items: Chat[]; nextCursor: string | null }>(
    '/api/ai/chats',
    { cursor },
    { fetcher, headers }
  );
}

export function searchChats(query: string, fetcher?: typeof fetch) {
  return post<Chat[]>('/api/ai/chats/search', { query }, { fetcher });
}

export function chatInfo(chatId: string, fetcher?: typeof fetch, headers?: Record<string, string>) {
  return post<ChatBody>('/api/ai/chats/info', { chatId }, { fetcher, headers });
}

export function renameChat(chatId: string, title: string, fetcher?: typeof fetch) {
  return post<Chat>('/api/ai/chats/update', { chatId, title }, { fetcher });
}

export function deleteChat(chatId: string, fetcher?: typeof fetch) {
  return post<{ status: string }>('/api/ai/chats/delete', { chatId }, { fetcher });
}

export function resolvePlan(
  messageId: string,
  decision: 'confirm' | 'reject',
  fetcher?: typeof fetch
) {
  return post<{ status: string; results: { tool: string; ok: boolean; error?: string }[] }>(
    '/api/ai/chats/resolve-plan',
    { messageId, decision },
    { fetcher }
  );
}

export type ChatFile = {
  id: string;
  fileName: string;
  fileSize: number | null;
  mimeType: string | null;
};

export async function attachFile(file: File): Promise<ChatFile> {
  const body = new FormData();
  body.append('file', file);

  const response = await fetch(`${apiBase()}/api/ai/chats/attach`, {
    method: 'POST',
    credentials: 'include',
    body
  });
  if (!response.ok) {
    const failure = (await response.json().catch(() => ({}))) as {
      code?: string;
      message?: string;
    };
    throw new ApiError(
      response.status,
      failure.code ?? 'error.common.unknown',
      failure.message ?? '',
      {}
    );
  }
  return (await response.json()) as ChatFile;
}

export async function* sendMessage(
  values: {
    message: string;
    chatId?: string;
    mentionedPageIds?: string[];
    attachmentIds?: string[];
  },
  signal?: AbortSignal
): AsyncGenerator<Frame> {
  const response = await fetch(`${apiBase()}/api/ai/chats/send`, {
    method: 'POST',
    credentials: 'include',
    signal,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(withLocale(values))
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

  yield* readFrames(chunks());
}
