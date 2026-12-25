import { post } from '$lib/api/client';

export function collabToken(fetcher?: typeof fetch) {
  return post<{ token: string }>('/api/auth/collab-token', {}, { fetcher });
}

export function collabAddress(documentName: string): string {
  const secure = window.location.protocol === 'https:';
  const query = new URLSearchParams({ documentName }).toString();
  return `${secure ? 'wss' : 'ws'}://${window.location.host}/collab?${query}`;
}

export function documentName(pageId: string): string {
  return `page.${pageId}`;
}

export function localCopyName(pageId: string): string {
  return `copy.${documentName(pageId)}`;
}

export const DOCUMENT_UNREADABLE = 'document.unreadable';
export const ACCESS_REVOKED = 'access.revoked';
export const ACCESS_CHANGED = 'access.changed';

export type CollabStatus = 'connecting' | 'ready' | 'offline';

export function nextStatus(current: CollabStatus, reported: string): CollabStatus {
  if (reported === 'connected') return 'ready';
  if (current === 'offline') return 'offline';
  return 'connecting';
}

export function seedDecision(state: {
  fromServer: boolean;
  fromBrowser: boolean;
  empty: boolean;
  content: unknown;
}): 'wait' | 'seed' | 'skip' {
  if (!state.fromServer || !state.fromBrowser) return 'wait';
  return state.empty && state.content ? 'seed' : 'skip';
}

export function plainText(content: unknown): string[] {
  const lines: string[] = [];

  const walk = (node: unknown, into: string[]): void => {
    if (Array.isArray(node)) {
      for (const one of node) walk(one, into);
      return;
    }
    if (!node || typeof node !== 'object') return;

    const shape = node as { type?: string; text?: string; content?: unknown };
    if (typeof shape.text === 'string') {
      into.push(shape.text);
      return;
    }
    if (shape.content === undefined) return;

    const own: string[] = [];
    walk(shape.content, own);
    const joined = own.join('').trim();
    if (joined) into.push(joined);
  };

  const collected: string[] = [];
  const root = content as { content?: unknown } | null;
  walk(root?.content ?? content, collected);
  for (const one of collected) {
    const clean = one.trim();
    if (clean) lines.push(clean);
  }
  return lines;
}
