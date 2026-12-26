import { post } from '$lib/api/client';

export type LdapAnswer = { success: boolean; userHasMfa?: boolean; requiresMfaSetup?: boolean };

export function ldapLogin(
  providerId: string,
  values: { username: string; password: string },
  fetcher?: typeof fetch
) {
  return post<LdapAnswer>(`/api/sso/ldap/${providerId}/login`, values, { fetcher });
}
