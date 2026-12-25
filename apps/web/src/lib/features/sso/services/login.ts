import { post } from '$lib/api/client';

export function ldapLogin(
  providerId: string,
  values: { username: string; password: string },
  fetcher?: typeof fetch
) {
  return post<{ status: string }>(`/api/sso/ldap/${providerId}/login`, values, { fetcher });
}
