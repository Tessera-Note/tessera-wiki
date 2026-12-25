import { apiBase } from '$lib/api/base';
import { ApiError } from '$lib/api/client';

export type McpTool = { name: string; description: string };

type Rpc = {
  result?: { tools?: { name?: string; description?: string }[] };
  error?: { code?: number; message?: string };
};

export async function listMcpTools(
  fetcher?: typeof fetch,
  headers?: Record<string, string>
): Promise<McpTool[]> {
  const call = fetcher ?? fetch;
  const response = await call(`${apiBase()}/api/mcp`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json', ...(headers ?? {}) },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
  });

  if (!response.ok) {
    const body = await response.text();
    let code = 'error.common.unknown';
    try {
      code = (JSON.parse(body) as { code?: string }).code ?? code;
    } catch {}
    throw new ApiError(response.status, code, '', {});
  }

  const body = (await response.json()) as Rpc;
  if (body.error) {
    throw new ApiError(500, 'error.mcp.disabled', body.error.message ?? '', {});
  }

  return (body.result?.tools ?? [])
    .filter((one): one is { name: string; description?: string } => Boolean(one?.name))
    .map((one) => ({ name: one.name, description: one.description ?? '' }));
}

export function mcpAddress(): string {
  if (typeof window === 'undefined') return '/api/mcp';
  return `${window.location.origin}/api/mcp`;
}
