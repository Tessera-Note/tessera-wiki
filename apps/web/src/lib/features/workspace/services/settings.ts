import { get, post } from '$lib/api/client';

export type WorkspaceSettings = {
  id: string;
  name: string | null;
  description: string | null;
  hostname: string | null;
  trashRetentionDays: number | null;
  enforceMfa: boolean;
  enforceSso: boolean;
  disablePublicSharing: boolean;
  restrictApiToAdmins: boolean;
  allowMemberTemplates: boolean;
  allowPersonalSpaces: boolean;
  aiChatEnabled: boolean;
  aiSearchEnabled: boolean;
  aiGenerativeEnabled: boolean;
  emailDomains: string[];
  mcpEnabled: boolean;
  defaultPageEditMode: string;
  isScimEnabled: boolean;
};

export type WorkspacePatch = Partial<
  Omit<WorkspaceSettings, 'id' | 'hostname'> & { trashRetentionDays: number }
>;

export const DEFAULT_TRASH_RETENTION_DAYS = 30;

export function trashRetentionShown(value: string): number {
  const days = Number(value);
  return value.trim() !== '' && days > 0 ? days : DEFAULT_TRASH_RETENTION_DAYS;
}

export function trashRetentionInput(next: string, previous: string): string {
  return /^\d*$/.test(next) ? next : previous;
}

export function workspaceSettings(fetcher?: typeof fetch, headers?: Record<string, string>) {
  return get<WorkspaceSettings>('/api/workspace/settings', { fetcher, headers });
}

export type Version = {
  currentVersion: string;
  latestVersion: string | null;
  releaseUrl: string;
  docsUrl: string;
  apiDocsUrl: string;
};

export function version(fetcher?: typeof fetch, headers?: Record<string, string>) {
  return post<Version>('/api/version', {}, { fetcher, headers });
}

export function updateWorkspace(values: WorkspacePatch, fetcher?: typeof fetch) {
  return post<WorkspaceSettings>('/api/workspace/update', values, { fetcher });
}

export function rehostImages(fetcher?: typeof fetch) {
  return post<{ scheduled: boolean }>('/api/workspace/rehost-images', {}, { fetcher });
}
