export type LoginProvider = { id: string; name: string; type: string };

export function loginUrl({ type, id }: LoginProvider, redirect?: string | null): string {
  const url = ['/api/sso', type, ...(type === 'google' ? [] : [id]), 'login'].join('/');
  return redirect ? `${url}?${new URLSearchParams({ redirect })}` : url;
}

export function autoLogin(
  { enforceSso, authProviders }: { enforceSso: boolean; authProviders: LoginProvider[] },
  { attempted, failed }: { attempted: boolean; failed: boolean }
): LoginProvider | null {
  const [only, ...others] = authProviders;
  const theOnlyWay = enforceSso && only && others.length === 0 && only.type !== 'ldap';
  return theOnlyWay && !attempted && !failed ? only : null;
}
