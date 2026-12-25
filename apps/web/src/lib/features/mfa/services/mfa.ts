import { post } from '$lib/api/client';

export type MfaStatus = {
  enabled: boolean;
  method: string | null;
  backupCodesLeft: number;
  backupCodesLow: boolean;
  enforced: boolean;
};

export type MfaSetup = { secret: string; uri: string };

export function mfaStatus(fetcher?: typeof fetch, headers?: Record<string, string>) {
  return post<MfaStatus>('/api/mfa/status', {}, { fetcher, headers });
}

export function mfaSetup(fetcher?: typeof fetch) {
  return post<MfaSetup>('/api/mfa/setup', {}, { fetcher });
}

export function mfaEnable(code: string, fetcher?: typeof fetch) {
  return post<{ backupCodes: string[] }>('/api/mfa/enable', { code }, { fetcher });
}

export function resetMfaFor(userId: string, fetcher?: typeof fetch) {
  return post<{ success: boolean }>('/api/mfa/reset', { userId }, { fetcher });
}

export function mfaDisable(code: string, fetcher?: typeof fetch) {
  return post<{ success: boolean }>('/api/mfa/disable', { code }, { fetcher });
}

export function mfaNewBackupCodes(code: string, fetcher?: typeof fetch) {
  return post<{ backupCodes: string[] }>('/api/mfa/generate-backup-codes', { code }, { fetcher });
}
