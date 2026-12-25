import { get } from './client';

export type User = {
  id: string;
  name: string | null;
  email: string;
  avatarUrl: string | null;
  role: string | null;
  locale: string | null;
  settings: {
    preferences?: { fullPageWidth?: boolean; pageEditMode?: string; editorToolbar?: boolean };
    notifications?: Record<string, boolean>;
  } | null;
};

export type Workspace = {
  id: string;
  name: string | null;
  hostname: string | null;
  logo: string | null;
  allowPersonalSpaces?: boolean;
  aiChatEnabled?: boolean;
  aiGenerativeEnabled?: boolean;
  allowMemberTemplates?: boolean;
  defaultPageEditMode?: string;
  memberCount?: number;
};

export type Session = {
  user: User;
  workspace: Workspace;
};

export async function readSession(fetcher: typeof fetch, headers?: Record<string, string>) {
  try {
    return await get<Session>('/api/auth/me', { fetcher, headers });
  } catch {
    return null;
  }
}
