export type ToolCall = {
  id?: string | null;
  name?: string | null;
  args?: unknown;
  result?: unknown;
};

export const TOOL_LABELS: Record<string, string> = {
  list_spaces: 'Listed spaces',
  list_pages: 'Listed pages',
  get_page: 'Read page',
  search_workspace: 'Searched pages',
  search_semantic: 'Searched by meaning',
  search_web: 'Searched the web',
  create_page: 'Created page',
  update_page: 'Updated page'
};

export function toolLabel(name: string | null | undefined, t: (key: string) => string): string {
  if (!name) return '';
  const known = TOOL_LABELS[name];
  return known ? t(known) : name;
}

export function toolCalls(raw: unknown): ToolCall[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((one): one is ToolCall => typeof one === 'object' && one !== null);
}
