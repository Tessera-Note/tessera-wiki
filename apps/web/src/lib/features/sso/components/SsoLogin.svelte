<script lang="ts">
  import { goto, invalidateAll } from '$app/navigation';
  import { IconBrandGoogle, IconLock, IconServer } from '@tabler/icons-svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Field from '$lib/components/ui/Field.svelte';
  import Notice from '$lib/components/ui/Notice.svelte';
  import TextInput from '$lib/components/ui/TextInput.svelte';
  import { errorText } from '$lib/api/failure';
  import type { PublicWorkspace } from '$lib/features/auth/services/auth';
  import { autoLogin, loginUrl } from '$lib/features/sso/login';
  import type { LoginProvider } from '$lib/features/sso/login';
  import { ldapLogin } from '$lib/features/sso/services/login';
  import { locale } from '$lib/stores/i18n.svelte';

  type Props = {
    workspace: PublicWorkspace | null;
    redirect?: string | null;
    failed?: boolean;
  };
  const { workspace, redirect = null, failed = false }: Props = $props();

  const t = $derived(locale.t);

  const providers = $derived(workspace?.authProviders ?? []);

  let asking = $state<LoginProvider | null>(null);
  let username = $state('');
  let password = $state('');
  let busy = $state(false);
  let failure = $state<string | null>(null);

  const MARK = 'tessera.ssoAutoAttempt';
  const MARK_LIFE_MS = 5 * 60 * 1000;

  function inTab<T>(use: (storage: Storage) => T): T | null {
    try {
      return use(sessionStorage);
    } catch {
      return null;
    }
  }

  const leaveFor = (provider: LoginProvider) => {
    window.location.href = loginUrl(provider, redirect);
  };

  $effect(() => {
    if (!workspace) return;
    const left = Number(inTab((storage) => storage.getItem(MARK)));
    const attempted = Date.now() - left < MARK_LIFE_MS;
    const provider = autoLogin(workspace, { attempted, failed });
    if (!provider) return;
    inTab((storage) => storage.setItem(MARK, `${Date.now()}`));
    leaveFor(provider);
  });

  function choose(provider: LoginProvider) {
    if (provider.type !== 'ldap') return leaveFor(provider);
    asking = provider;
    failure = null;
  }

  async function signIn(event: SubmitEvent) {
    event.preventDefault();
    if (!asking) return;

    failure = null;
    busy = true;
    try {
      const answer = await ldapLogin(asking.id, { username, password });
      if (answer.userHasMfa || answer.requiresMfaSetup) {
        const query = redirect ? `?redirect=${encodeURIComponent(redirect)}` : '';
        await goto(`${answer.userHasMfa ? '/login/mfa' : '/login/mfa-setup'}${query}`);
        return;
      }
      await invalidateAll();
      await goto(redirect ?? '/home');
    } catch (error) {
      failure = errorText(error, t);
    } finally {
      busy = false;
    }
  }

  const ICONS: Record<string, typeof IconLock> = { google: IconBrandGoogle, ldap: IconServer };
</script>

{#if providers.length > 0}
  <div data-component="SsoLogin" class="mb-4">
    {#if failed}
      <Notice message={t('Single sign-on failed. Try again or sign in with a password.')} />
    {/if}

    <div class="flex flex-col gap-2">
      {#each providers as provider (provider.id)}
        {@const Icon = ICONS[provider.type] ?? IconLock}
        <button
          class="flex h-9 w-full items-center justify-center gap-2 rounded border border-border bg-surface px-3 text-sm font-medium text-text hover:bg-surface-hover"
          type="button"
          onclick={() => choose(provider)}
        >
          <Icon size={16} stroke={1.7} />
          {t('Sign in with {{provider}}', { provider: provider.name })}
        </button>
      {/each}
    </div>

    {#if asking}
      <form class="mt-3 rounded-md border border-border bg-surface p-3" onsubmit={signIn}>
        {#if failure}<Notice message={failure} />{/if}
        <Field label={t('LDAP username')}>
          <TextInput bind:value={username} autocomplete="username" required />
        </Field>
        <Field label={t('Password')}>
          <TextInput
            bind:value={password}
            type="password"
            autocomplete="current-password"
            required
          />
        </Field>
        <div class="flex gap-2">
          <Button type="submit" disabled={busy}>{busy ? t('Loading...') : t('Sign In')}</Button>
          <Button variant="quiet" onclick={() => (asking = null)}>{t('Cancel')}</Button>
        </div>
      </form>
    {/if}

    {#if !workspace?.enforceSso}
      <div class="my-4 h-px bg-border"></div>
    {/if}
  </div>
{/if}
