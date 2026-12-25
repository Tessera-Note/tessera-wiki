import { ApiError } from '$lib/api/failure';
import { get, post } from '$lib/api/client';

export type LicenseStatus = {
  devBuild: boolean;
  valid: boolean;
  reason: string | null;
  graceDaysLeft: number | null;
  instance: string | null;
  activeMembers: number;
  overSeats: boolean;
  checkedAt: string | null;
  onlineError: string | null;
  license: {
    licenseId: string;
    customer: string;
    seats: number;
    expiresAt: string | null;
    onlineCheckDays: number | null;
  } | null;
};

const EXPIRY_NOTICE_DAYS = 14;

export function licenseStatus(fetcher?: typeof fetch, headers?: Record<string, string>) {
  return get<LicenseStatus>('/api/license/status', { fetcher, headers });
}

export function isLocked(status: LicenseStatus | null): boolean {
  return status !== null && !status.devBuild && !status.valid;
}

export function graceText(
  status: LicenseStatus,
  t: (key: string, values?: Record<string, string | number>) => string,
  now = Date.now()
): string | null {
  if (status.graceDaysLeft === null) return null;
  const count = Math.max(1, status.graceDaysLeft);
  const end = status.license?.expiresAt;
  return end && new Date(end).getTime() <= now
    ? t('The wiki will lock in {{count}} days, renew the license', { count })
    : t('The wiki will lock in {{count}} days, the license server cannot be reached', { count });
}

export function expiresSoon(status: LicenseStatus | null, now = Date.now()): string | null {
  const end = status?.valid ? status.license?.expiresAt : null;
  if (!end) return null;
  const left = new Date(end).getTime() - now;
  return left > 0 && left <= EXPIRY_NOTICE_DAYS * 86_400_000 ? end : null;
}

export async function installLicense(file: File) {
  let license: unknown;
  try {
    license = JSON.parse(await file.text());
  } catch {
    throw new ApiError(400, 'error.license.invalid', '', { reason: 'malformed' });
  }
  return post<LicenseStatus>('/api/license/install', license);
}

export function recheckLicense() {
  return post<LicenseStatus>('/api/license/recheck');
}
