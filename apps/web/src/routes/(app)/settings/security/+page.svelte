<script lang="ts">
  import { invalidateAll } from '$app/navigation';
  import Button from '$lib/components/ui/Button.svelte';
  import Confirm from '$lib/components/ui/Confirm.svelte';
  import Field from '$lib/components/ui/Field.svelte';
  import Notice from '$lib/components/ui/Notice.svelte';
  import Panel from '$lib/components/ui/Panel.svelte';
  import QrCode from '$lib/components/ui/QrCode.svelte';
  import TextInput from '$lib/components/ui/TextInput.svelte';
  import { errorText } from '$lib/api/failure';
  import {
    mfaDisable,
    mfaEnable,
    mfaNewBackupCodes,
    mfaSetup,
    type MfaSetup
  } from '$lib/features/mfa/services/mfa';
  import { revokeOtherSessions, revokeSession } from '$lib/features/auth/services/sessions';
  import { locale } from '$lib/stores/i18n.svelte';
  import type { PageData } from './$types';

  type Props = { data: PageData };
  const { data }: Props = $props();

  const t = $derived(locale.t);

  let busy = $state<string | null>(null);
  let failure = $state<string | null>(null);
  let setup = $state<MfaSetup | null>(null);
  let code = $state('');
  let renewCode = $state('');
  let disableCode = $state('');
  let codes = $state<string[] | null>(null);

  async function act(key: string, action: () => Promise<unknown>) {
    busy = key;
    failure = null;
    try {
      await action();
    } catch (error) {
      failure = errorText(error, t);
    } finally {
      busy = null;
    }
  }

  const begin = () =>
    act('setup', async () => {
      codes = null;
      setup = await mfaSetup();
    });

  const confirm = (event: SubmitEvent) => {
    event.preventDefault();
    return act('enable', async () => {
      const answer = await mfaEnable(code.trim());
      codes = answer.backupCodes;
      setup = null;
      code = '';
      await invalidateAll();
    });
  };

  const turnOff = (event: SubmitEvent) => {
    event.preventDefault();
    return act('disable', async () => {
      await mfaDisable(disableCode.trim());
      disableCode = '';
      codes = null;
      await invalidateAll();
    });
  };

  const renew = (event: SubmitEvent) => {
    event.preventDefault();
    return act('codes', async () => {
      const answer = await mfaNewBackupCodes(renewCode.trim());
      codes = answer.backupCodes;
      renewCode = '';
      await invalidateAll();
    });
  };
  const when = (value: string | null | undefined) =>
    value
      ? new Intl.DateTimeFormat(locale.current, {
          dateStyle: 'medium',
          timeStyle: 'short'
        }).format(new Date(value))
      : '—';
</script>

<svelte:head><title>{t('2-step verification')} · Tessera</title></svelte:head>

<section data-route="settings-security">
  <h1 class="mb-6 text-2xl font-semibold">{t('2-step verification')}</h1>

  {#if failure}<Notice message={failure} />{/if}

  {#if data.status.enforced && !data.status.enabled}
    <Notice
      tone="info"
      message={t(
        'Everyone who signs in with an email and a password will have to set up a second step first.'
      )}
    />
  {/if}

  {#if codes}
    <Panel
      title={t('Save your backup codes')}
      hint={t(
        'If you lose your authenticator app, one of these codes will let you in. Each of them works once.'
      )}
    >
      <ul class="mb-3 grid grid-cols-2 gap-1 font-mono text-sm">
        {#each codes as one (one)}
          <li class="rounded bg-surface px-2 py-1">{one}</li>
        {/each}
      </ul>
      <Button variant="quiet" onclick={() => (codes = null)}
        >{t('I wrote the codes down, go on')}</Button
      >
    </Panel>
  {/if}

  {#if !data.status.enabled}
    <Panel
      title={t('Set up two-factor authentication')}
      hint={t(
        'After the password you also enter a code from an app on your phone. A stolen password alone does not open the account.'
      )}
    >
      {#if setup}
        <div class="mb-3">
          <p class="mb-2 text-sm">{t('1. Open your authenticator app and scan this code')}</p>
          <QrCode
            value={setup.uri}
            label={t('1. Open your authenticator app and scan this code')}
          />
        </div>
        <p class="mb-2 text-sm">{t('If the camera does not work, type this key into the app:')}</p>
        <p class="mb-3 break-all rounded bg-surface px-3 py-2 font-mono text-sm">{setup.secret}</p>
        <p class="mb-3 break-all text-xs text-text-muted">{setup.uri}</p>

        <form onsubmit={confirm}>
          <Field label={t('Six digits from your authenticator app')}>
            <TextInput bind:value={code} placeholder="123456" />
          </Field>
          <Button type="submit" disabled={busy === 'enable'}>
            {busy === 'enable' ? t('Loading...') : t('Continue')}
          </Button>
        </form>
      {:else}
        <Button disabled={busy === 'setup'} onclick={begin}>
          {busy === 'setup' ? t('Loading...') : t('Add to authenticator')}
        </Button>
      {/if}
    </Panel>
  {:else}
    <Panel
      title={t('Two-factor authentication')}
      hint={t('Two-factor authentication is on: a password alone does not open your account.')}
    >
      <p class="mb-4 text-sm text-text-muted">
        {t('Backup codes')}: {data.status.backupCodesLeft}
        {#if data.status.backupCodesLow}
          <span class="ms-1 text-danger">
            {t('Few backup codes left. Regenerate them while you can still sign in.')}
          </span>
        {/if}
      </p>

      <form class="mb-6" onsubmit={renew}>
        <Field
          label={t('Generate new backup codes')}
          hint={t('New backup codes can be made at any time. The old ones stop working at once.')}
        >
          <TextInput
            bind:value={renewCode}
            placeholder={t('Enter a 6-digit code or 8-character backup code')}
          />
        </Field>
        <Button type="submit" disabled={busy === 'codes'}>
          {busy === 'codes' ? t('Loading...') : t('Generate new backup codes')}
        </Button>
      </form>

      <form onsubmit={turnOff}>
        <Field
          label={t('Disable two-factor authentication')}
          hint={t(
            'A password alone will then open your account, and it becomes easier to break into.'
          )}
        >
          <TextInput
            bind:value={disableCode}
            placeholder={t('Enter a 6-digit code or 8-character backup code')}
          />
        </Field>
        <Button type="submit" disabled={busy === 'disable' || data.status.enforced}>
          {busy === 'disable' ? t('Loading...') : t('Disable')}
        </Button>
        {#if data.status.enforced}
          <p class="mt-2 text-xs text-text-muted">
            {t('The workspace requires the second step, so it cannot be turned off.')}
          </p>
        {/if}
      </form>
    </Panel>
  {/if}

  <h2 class="mb-2 mt-8 text-xl font-semibold">{t('Active sessions')}</h2>

  <div class="card-soft mb-4 overflow-x-auto rounded-md border border-border bg-surface-raised">
    <table data-component="SessionTable" class="w-full text-start text-sm">
      <thead class="border-b border-border text-text-muted">
        <tr>
          <th class="p-3 font-medium">{t('Device Name')}</th>
          <th class="p-3 font-medium">{t('Created')}</th>
          <th class="p-3 font-medium">{t('Last used')}</th>
          <th class="p-3"></th>
        </tr>
      </thead>
      <tbody>
        {#each data.sessions as one (one.id)}
          <tr class="border-b border-border last:border-0">
            <td class="p-3">
              <span class="font-medium">{one.deviceName ?? t('Unknown device')}</span>
              {#if one.isCurrent}
                <span class="ms-2 rounded bg-surface px-2 py-0.5 text-xs text-text-muted">
                  {t('This Device')}
                </span>
              {/if}
              {#if one.userAgent}
                <p class="mt-1 line-clamp-2 text-xs text-text-muted">{one.userAgent}</p>
              {/if}
            </td>
            <td class="p-3 text-text-muted">{when(one.createdAt)}</td>
            <td class="p-3 text-text-muted">{when(one.lastActiveAt)}</td>
            <td class="p-3 text-end">
              {#if !one.isCurrent}
                <Confirm
                  label={t('Log out')}
                  question={t('Log out')}
                  disabled={busy === one.id}
                  onconfirm={() =>
                    act(one.id, async () => {
                      await revokeSession(one.id);
                      await invalidateAll();
                    })}
                />
              {/if}
            </td>
          </tr>
        {:else}
          <tr>
            <td class="p-6 text-center text-text-muted" colspan="4">{t('No active sessions')}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  {#if data.sessions.filter((one) => !one.isCurrent).length > 0}
    <Confirm
      label={t('Sign out everywhere except here')}
      question={t('Log out')}
      disabled={busy === 'sessions'}
      onconfirm={() =>
        act('sessions', async () => {
          await revokeOtherSessions();
          await invalidateAll();
        })}
    />
  {/if}
</section>
