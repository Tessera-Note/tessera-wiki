import { apiBase } from '$lib/api/base';
import { ApiError } from '$lib/api/client';
import { post } from '$lib/api/client';
import { fileNameOf } from './file-name';

export const EXPORT_FORMATS = [
  { value: 'markdown', label: 'Markdown' },
  { value: 'html', label: 'HTML' }
] as const;

export const IMPORT_ACCEPT = '.md,.markdown,.html,.htm,.docx,.odt,.pdf,.csv,.xlsx';

export const TABLE_ACCEPT = ['.csv', '.xlsx'];

export function isTable(name: string): boolean {
  const lowered = (name || '').toLowerCase();
  return TABLE_ACCEPT.some((one) => lowered.endsWith(one));
}

export const IMPORT_ZIP_ACCEPT = '.zip';

export const IMPORT_SOURCES = [
  { value: 'generic', label: 'Tessera export' },
  { value: 'notion', label: 'Notion export' },
  { value: 'confluence', label: 'Confluence export' }
] as const;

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

async function save(response: Response, fallback: string): Promise<void> {
  const name = fileNameOf(response.headers.get('content-disposition'), fallback);
  const blob = await response.blob();
  const address = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = address;
  link.download = name;
  link.click();
  URL.revokeObjectURL(address);
}

async function download(path: string, body: unknown, fallback: string): Promise<void> {
  const response = await fetch(`${apiBase()}${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!response.ok) await fail(response);
  await save(response, fallback);
}

export function exportPage(values: {
  pageId: string;
  format: string;
  includeChildren?: boolean;
  includeAttachments?: boolean;
  fallbackName: string;
}): Promise<void> {
  return download(
    '/api/pages/export',
    {
      pageId: values.pageId,
      format: values.format,
      includeChildren: values.includeChildren ?? false,
      includeAttachments: values.includeAttachments ?? false
    },
    values.fallbackName
  );
}

export function exportDocx(pageId: string, fallbackName: string): Promise<void> {
  return download('/api/docx-export', { pageId }, fallbackName);
}

export function exportSpace(values: {
  spaceId: string;
  format: string;
  includeAttachments?: boolean;
  includeContext?: boolean;
  fallbackName: string;
}): Promise<void> {
  return download(
    '/api/spaces/export',
    {
      spaceId: values.spaceId,
      format: values.format,
      includeAttachments: values.includeAttachments ?? false,
      includeContext: values.includeContext ?? false
    },
    values.fallbackName
  );
}

export type ImportedPage = {
  id: string;
  slugId: string;
  title: string | null;
  spaceId: string;
  parentPageId: string | null;
};

export async function importFile(values: {
  file: File;
  spaceId: string;
  parentPageId?: string;
  asBase?: boolean;
}): Promise<ImportedPage> {
  const body = new FormData();
  body.append('file', values.file);
  body.append('spaceId', values.spaceId);
  if (values.parentPageId) body.append('parentPageId', values.parentPageId);
  if (values.asBase) body.append('asBase', 'true');

  const response = await fetch(`${apiBase()}/api/pages/import`, {
    method: 'POST',
    credentials: 'include',
    body
  });
  if (!response.ok) await fail(response);
  return (await response.json()) as ImportedPage;
}

export type FileTask = {
  id: string;
  type: string;
  source: string | null;
  status: string;
  fileName: string | null;
  fileSize: number | null;
  errorMessage: string | null;
  spaceId: string | null;
  pageId: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

export async function importArchive(values: {
  file: File;
  spaceId: string;
  source: string;
}): Promise<FileTask> {
  const body = new FormData();
  body.append('file', values.file);
  body.append('spaceId', values.spaceId);
  body.append('source', values.source);

  const response = await fetch(`${apiBase()}/api/pages/import-zip`, {
    method: 'POST',
    credentials: 'include',
    body
  });
  if (!response.ok) await fail(response);
  return (await response.json()) as FileTask;
}

const TASKS_SHOWN = 20;
const TASK_PAGES = 5;

export async function listImportTasks(fetcher?: typeof fetch, headers?: Record<string, string>) {
  const found: FileTask[] = [];
  let cursor: string | null | undefined;
  for (let page = 0; page < TASK_PAGES && found.length < TASKS_SHOWN; page++) {
    const { items, meta } = await post<{
      items: FileTask[];
      meta: { limit: number; hasNextPage: boolean; nextCursor: string | null };
    }>('/api/file-tasks', { cursor, limit: 100 }, { fetcher, headers });
    found.push(...items.filter((one) => one.type === 'import'));
    cursor = meta.nextCursor;
    if (!cursor) break;
  }
  return found.slice(0, TASKS_SHOWN);
}

export function importTaskInfo(fileTaskId: string, fetcher?: typeof fetch) {
  return post<FileTask>('/api/file-tasks/info', { fileTaskId }, { fetcher });
}
