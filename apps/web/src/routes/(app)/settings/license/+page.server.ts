import { error } from '@sveltejs/kit';
import { ApiError, get, post } from '$lib/api/client';
import { isLocked } from '$lib/features/workspace/services/license';
import type { PageServerLoad } from './$types';

type WorkspaceInfo = {
  id: string;
  name: string | null;
  hostname: string | null;
  memberCount: number | null;
};

type Version = {
  currentVersion: string;
  latestVersion: string | null;
  releaseUrl: string;
};

export const load: PageServerLoad = async ({ fetch, request, parent }) => {
  const { license, session } = await parent();
  if (isLocked(license)) {
    return { workspace: { id: session.workspace.id, memberCount: null }, version: null };
  }

  const cookie = request.headers.get('cookie');
  const headers = cookie ? { cookie } : undefined;

  try {
    const [workspace, version] = await Promise.all([
      get<WorkspaceInfo>('/api/workspace/info', { fetcher: fetch, headers }),
      post<Version>('/api/version', {}, { fetcher: fetch, headers }).catch(() => null)
    ]);
    return { workspace, version };
  } catch (failure) {
    if (failure instanceof ApiError) {
      error(failure.status, { message: failure.message, code: failure.code });
    }
    throw failure;
  }
};
