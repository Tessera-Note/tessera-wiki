import { post } from '$lib/api/client';

export type Comment = {
  id: string;
  content: unknown;
  creatorId: string | null;
  creatorName?: string | null;
  creatorAvatarUrl?: string | null;
  parentCommentId: string | null;
  selection?: string | null;
  resolvedAt: string | null;
  createdAt: string;
  pageId?: string;
};

export function listComments(
  pageId: string,
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<Comment[]>('/api/comments/list', { pageId }, { fetcher, headers });
}

export function createComment(
  values: { pageId: string; content: unknown; parentCommentId?: string; selection?: string },
  fetcher?: typeof fetch
) {
  return post<Comment>(
    '/api/comments/create',
    {
      pageId: values.pageId,
      parentCommentId: values.parentCommentId,
      selection: values.selection,
      content: values.content
    },
    { fetcher }
  );
}

export function commentInfo(
  commentId: string,
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<Comment>('/api/comments/info', { commentId }, { fetcher, headers });
}

export function updateComment(commentId: string, content: unknown, fetcher?: typeof fetch) {
  return post<Comment>('/api/comments/update', { commentId, content }, { fetcher });
}

export function deleteComment(commentId: string, fetcher?: typeof fetch) {
  return post<{ status: string }>('/api/comments/delete', { commentId }, { fetcher });
}

export function resolveComment(commentId: string, resolved: boolean, fetcher?: typeof fetch) {
  return post<Comment>('/api/comments/resolve', { commentId, resolved }, { fetcher });
}
