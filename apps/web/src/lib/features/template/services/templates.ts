import { post } from '$lib/api/client';

export type Template = {
  id: string;
  title: string;
  description: string | null;
  icon: string | null;
  spaceId: string | null;
  creatorId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type TemplateBody = Template & { content: unknown };

export type MadePage = {
  id: string;
  slugId: string;
  title: string | null;
  icon: string | null;
  spaceId: string;
};

export type TemplatePage = {
  items: Template[];
  meta: { nextCursor: string | null };
};

export function listTemplates(
  values: { spaceId?: string; cursor?: string; limit?: number } = {},
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<TemplatePage>('/api/templates/', values, { fetcher, headers });
}

export function templateInfo(
  templateId: string,
  fetcher?: typeof fetch,
  headers?: Record<string, string>
) {
  return post<TemplateBody>('/api/templates/info', { templateId }, { fetcher, headers });
}

export function createTemplate(
  values: {
    title: string;
    description?: string;
    icon?: string;
    content?: unknown;
    spaceId?: string;
  },
  fetcher?: typeof fetch
) {
  return post<Template>('/api/templates/create', values, { fetcher });
}

export function updateTemplate(
  values: {
    templateId: string;
    title?: string;
    description?: string;
    icon?: string;
    content?: unknown;
    moveToSpaceId?: string;
    move?: boolean;
  },
  fetcher?: typeof fetch
) {
  return post<Template>('/api/templates/update', values, { fetcher });
}

export function deleteTemplate(templateId: string, fetcher?: typeof fetch) {
  return post<{ success: boolean }>('/api/templates/delete', { templateId }, { fetcher });
}

export function useTemplate(
  values: { templateId: string; spaceId: string; parentPageId?: string },
  fetcher?: typeof fetch
) {
  return post<MadePage>('/api/templates/use', values, { fetcher });
}
