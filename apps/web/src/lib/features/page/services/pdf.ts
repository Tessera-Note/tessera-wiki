import { apiBase } from '$lib/api/base';
import { ApiError, post } from '$lib/api/client';

export type RenderPage = { pageId: string; title: string | null; content: unknown };

export function exportPagePdf(
  values: { pageId: string; includeChildren?: boolean },
  fetcher?: typeof fetch
) {
  return post<{ fileTaskId: string; includedPages: number; totalPages: number }>(
    '/api/pdf-export/page',
    values,
    { fetcher }
  );
}

export function renderData(
  token: string,
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<{ pages: RenderPage[]; totalPages?: number }>(
    '/api/pdf-export/render',
    { token },
    { fetcher, headers }
  );
}

export type FileTask = {
  id: string;
  type: string | null;
  source: string | null;
  status: string | null;
  fileName: string;
  errorMessage: string | null;
};

export function listFileTasks(fetcher?: typeof fetch) {
  return post<{ items: FileTask[] }>('/api/file-tasks/', {}, { fetcher });
}

export async function downloadPdf(fileTaskId: string, fileName: string): Promise<void> {
  const response = await fetch(`${apiBase()}/api/pdf-export/download`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ fileTaskId })
  });

  if (!response.ok) {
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

  const blob = await response.blob();
  const address = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = address;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(address);
}
