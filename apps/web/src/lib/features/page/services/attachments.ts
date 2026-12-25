import { apiBase } from '$lib/api/base';
import { ApiError, post } from '$lib/api/client';

export type Attachment = {
  id: string;
  fileName: string;
  fileSize: number | null;
  mimeType: string | null;
  pageId: string | null;
  updatedAt: string | null;
  indexStatus?: string;
};

export function fetchImageUrl(pageId: string, url: string, fetcher?: typeof fetch) {
  return post<Attachment & { url: string }>(
    '/api/attachments/fetch-url',
    { pageId, url },
    { fetcher }
  );
}

export function attachmentInfo(attachmentId: string, fetcher?: typeof fetch) {
  return post<Attachment>('/api/files/info', { attachmentId }, { fetcher });
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes) return '0.0 KB';

  const step = 1024;
  const units = ['KB', 'MB', 'GB', 'TB', 'PB'];
  const kilobytes = bytes / step;
  const index = Math.min(
    Math.max(Math.floor(Math.log(kilobytes) / Math.log(step)), 0),
    units.length - 1
  );
  const size = kilobytes / step ** index;

  return `${size.toFixed(index === 0 ? 1 : 0)} ${units[index]}`;
}

export async function uploadPageFile(
  file: File,
  pageId: string,
  replaces?: string
): Promise<Attachment> {
  const body = new FormData();
  body.append('file', file);
  body.append('pageId', pageId);
  if (replaces) body.append('attachmentId', replaces);

  const response = await fetch(`${apiBase()}/api/files/upload`, {
    method: 'POST',
    credentials: 'include',
    body
  });

  if (!response.ok) {
    const text = await response.text();
    let code = 'error.common.unknown';
    let message = '';
    try {
      const parsed = JSON.parse(text) as { code?: string; message?: string };
      code = parsed.code ?? code;
      message = parsed.message ?? '';
    } catch {}
    throw new ApiError(response.status, code, message, {});
  }

  return (await response.json()) as Attachment;
}

export function attachmentUrl(attachment: Attachment): string {
  const stamp = attachment.updatedAt ? new Date(attachment.updatedAt).getTime() : Date.now();
  return `/api/files/${attachment.id}/${encodeURIComponent(attachment.fileName)}?t=${stamp}`;
}
