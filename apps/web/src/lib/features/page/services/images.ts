import { apiBase } from '$lib/api/base';
import { ApiError } from '$lib/api/client';

export type ImageKind = 'avatar' | 'workspace-icon' | 'space-icon';

export const IMAGE_ACCEPT = 'image/png,image/jpeg,image/gif,image/webp,image/svg+xml';

async function fail(response: Response): Promise<never> {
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

export async function uploadImage(
  kind: ImageKind,
  file: File,
  spaceId?: string
): Promise<{ fileName: string }> {
  const body = new FormData();
  body.append('file', file);
  body.append('type', kind);
  if (spaceId) body.append('spaceId', spaceId);

  const response = await fetch(`${apiBase()}/api/attachments/upload-image`, {
    method: 'POST',
    credentials: 'include',
    body
  });
  if (!response.ok) await fail(response);
  return (await response.json()) as { fileName: string };
}

export async function removeIcon(kind: ImageKind, spaceId?: string): Promise<void> {
  const response = await fetch(`${apiBase()}/api/attachments/remove-icon`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type: kind, spaceId })
  });
  if (!response.ok) await fail(response);
}

export function imageUrl(kind: ImageKind, fileName: string | null | undefined): string | null {
  if (!fileName) return null;
  if (fileName.startsWith('http')) return fileName;
  return `/api/attachments/img/${kind}/${encodeURIComponent(fileName)}`;
}
