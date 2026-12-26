<script lang="ts">
  import { browser } from '$app/environment';
  import { invalidateAll } from '$app/navigation';
  import Button from '$lib/components/ui/Button.svelte';
  import CopyButton from '$lib/components/ui/CopyButton.svelte';
  import Confirm from '$lib/components/ui/Confirm.svelte';
  import Field from '$lib/components/ui/Field.svelte';
  import Notice from '$lib/components/ui/Notice.svelte';
  import Panel from '$lib/components/ui/Panel.svelte';
  import Select from '$lib/components/ui/Select.svelte';
  import Textarea from '$lib/components/ui/Textarea.svelte';
  import TextInput from '$lib/components/ui/TextInput.svelte';
  import Toggle from '$lib/components/ui/Toggle.svelte';
  import { errorText } from '$lib/api/failure';
  import {
    createProvider,
    deleteProvider,
    updateProvider,
    type AuthProvider,
    type ProviderValues
  } from '$lib/features/sso/services/providers';
  import {
    createScimToken,
    renameScimToken,
    revokeScimToken,
    type CreatedScimToken
  } from '$lib/features/scim/services/tokens';
  import { updateWorkspace } from '$lib/features/workspace/services/settings';
  import { locale } from '$lib/stores/i18n.svelte';
  import type { PageData } from './$types';

  type Props = { data: PageData };
  const { data }: Props = $props();

  const t = $derived(locale.t);

  let busy = $state<string | null>(null);
  let failure = $state<string | null>(null);
  let mismatch = $state<{ appUrl: string; origin: string } | null>(null);

  const scimUrl = `${browser ? location.origin : ''}/api/scim/v2`;

  function addressesOf(type: AuthProvider['type'], id: string): [string, string][] {
    const root = `${browser ? location.origin : ''}/api/sso`;
    if (type === 'google') return [[t('Redirect address (callback)'), `${root}/google/callback`]];
    if (type === 'oidc') return [[t('Redirect address (callback)'), `${root}/oidc/${id}/callback`]];
    if (type === 'saml') {
      return [
        [t('Assertion address (ACS)'), `${root}/saml/${id}/callback`],
        [t('Service identifier (Entity ID)'), `${root}/saml/${id}/login`]
      ];
    }
    return [];
  }

  const setScim = (enabled: boolean) => {
    busy = 'scim';
    failure = null;
    return updateWorkspace({ isScimEnabled: enabled })
      .then(() => invalidateAll())
      .catch((error) => {
        failure = errorText(error, t);
      })
      .finally(() => {
        busy = null;
      });
  };

  let editing = $state<string | null>(null);

  type Draft = {
    name: string;
    type: AuthProvider['type'];
    isEnabled: boolean;
    allowSignup: boolean;
    groupSync: boolean;
    groupClaimName: string;
    matchClaimName: string;
    oidcIssuer: string;
    oidcClientId: string;
    oidcClientSecret: string;
    samlUrl: string;
    samlCertificate: string;
    ldapUrl: string;
    ldapBaseDn: string;
    ldapBindDn: string;
    ldapBindPassword: string;
    ldapUserSearchFilter: string;
    ldapTlsEnabled: boolean;
    ldapTlsCaCert: string;
  };

  const blank = (): Draft => ({
    name: '',
    type: 'oidc',
    isEnabled: false,
    allowSignup: false,
    groupSync: false,
    groupClaimName: '',
    matchClaimName: '',
    oidcIssuer: '',
    oidcClientId: '',
    oidcClientSecret: '',
    samlUrl: '',
    samlCertificate: '',
    ldapUrl: '',
    ldapBaseDn: '',
    ldapBindDn: '',
    ldapBindPassword: '',
    ldapUserSearchFilter: '',
    ldapTlsEnabled: false,
    ldapTlsCaCert: ''
  });

  let form = $state<Draft>(blank());

  let tokenName = $state('');
  let created = $state<CreatedScimToken | null>(null);
  let renaming = $state<string | null>(null);
  let newName = $state('');

  async function act(key: string, action: () => Promise<unknown>) {
    busy = key;
    failure = null;
    try {
      await action();
      await invalidateAll();
    } catch (error) {
      failure = errorText(error, t);
    } finally {
      busy = null;
    }
  }

  function begin(provider?: AuthProvider, warning: typeof mismatch = null) {
    mismatch = warning;
    editing = provider?.id ?? 'new';
    form = provider
      ? {
          ...blank(),
          name: provider.name,
          type: provider.type,
          isEnabled: provider.isEnabled,
          allowSignup: provider.allowSignup,
          groupSync: provider.groupSync,
          groupClaimName: provider.groupClaimName ?? '',
          matchClaimName: provider.matchClaimName ?? '',
          oidcIssuer: provider.oidcIssuer ?? '',
          oidcClientId: provider.oidcClientId ?? '',
          samlUrl: provider.samlUrl ?? '',
          samlCertificate: provider.samlCertificate ?? '',
          ldapUrl: provider.ldapUrl ?? '',
          ldapBaseDn: provider.ldapBaseDn ?? '',
          ldapBindDn: provider.ldapBindDn ?? '',
          ldapUserSearchFilter: provider.ldapUserSearchFilter ?? '',
          ldapTlsEnabled: provider.ldapTlsEnabled ?? false,
          ldapTlsCaCert: provider.ldapTlsCaCert ?? ''
        }
      : blank();
  }

  function save(event: SubmitEvent) {
    event.preventDefault();
    if (!form.name.trim()) return;

    return act('save', async () => {
      const values: ProviderValues = { ...form };
      if (!form.oidcClientSecret) delete values.oidcClientSecret;
      if (!form.ldapBindPassword) delete values.ldapBindPassword;

      const saved =
        editing === 'new'
          ? await createProvider(values)
          : await updateProvider(editing as string, values);
      mismatch = saved.appUrlMismatch ?? null;
      const next = editing === 'new' && ['oidc', 'saml'].includes(saved.type) ? saved : null;
      if (next) begin(next, mismatch);
      else editing = null;
    });
  }

  function makeToken(event: SubmitEvent) {
    event.preventDefault();
    if (!tokenName.trim()) return;
    return act('token', async () => {
      created = await createScimToken(tokenName.trim());
      tokenName = '';
    });
  }

  function rename(event: SubmitEvent, id: string) {
    event.preventDefault();
    if (!newName.trim()) return;
    return act(id, async () => {
      await renameScimToken(id, newName.trim());
      renaming = null;
    });
  }

  const kinds = ['OIDC', 'SAML', 'LDAP', 'Google'].map((one) => ({
    value: one.toLowerCase(),
    label: one
  }));

  const when = (value: string | null | undefined) =>
    value
      ? new Intl.DateTimeFormat(locale.current, { dateStyle: 'medium' }).format(new Date(value))
      : t('Never');
</script>

<svelte:head><title>{t('Single sign-on (SSO)')} · Tessera</title></svelte:head>

<section data-route="settings-sso">
  <h1 class="mb-6 text-2xl font-semibold">{t('Single sign-on (SSO)')}</h1>

  {#if failure}<Notice message={failure} />{/if}

  {#if mismatch}
    <Notice
      tone="info"
      message={t(
        'APP_URL on the server ({{appUrl}}) does not match the address this page is open at ({{origin}}). Sign-in through this provider will be rejected until they match. Update APP_URL in the server environment and restart, or open the app at that address.',
        mismatch
      )}
    />
  {/if}

  {#if editing}
    <form onsubmit={save}>
      <Panel title={editing === 'new' ? t('Add SSO provider') : t('Edit provider')}>
        <Field label={t('Provider name')}>
          <TextInput bind:value={form.name} />
        </Field>

        {#if editing === 'new'}
          <Field label={t('Type')}>
            <Select bind:value={form.type} options={kinds} />
          </Field>
        {/if}

        {#if form.type === 'oidc'}
          <Field label={t('Provider address (issuer)')}>
            <TextInput bind:value={form.oidcIssuer} placeholder="https://issuer.example.com" />
          </Field>
          <Field label={t('Client id')}>
            <TextInput bind:value={form.oidcClientId} />
          </Field>
          <Field
            label={t('Client secret')}
            hint={editing === 'new'
              ? undefined
              : t('Stored encrypted. Leave empty to keep the current key.')}
          >
            <TextInput type="password" bind:value={form.oidcClientSecret} />
          </Field>
        {:else if form.type === 'saml'}
          <Field label={t('SSO URL')}>
            <TextInput bind:value={form.samlUrl} />
          </Field>
          <Field label={t('Certificate')}>
            <Textarea bind:value={form.samlCertificate} rows={5} />
          </Field>
        {:else if form.type === 'google'}
          <p class="mb-4 text-sm text-text-muted">
            {t('Keys are set in the environment: GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.')}
          </p>
        {:else if form.type === 'ldap'}
          <Field label={t('LDAP URL')} hint="ldap://directory.example.com">
            <TextInput bind:value={form.ldapUrl} />
          </Field>
          <Field label={t('Base DN')}>
            <TextInput bind:value={form.ldapBaseDn} placeholder="dc=example,dc=com" />
          </Field>
          <Field label={t('Bind DN')}>
            <TextInput bind:value={form.ldapBindDn} />
          </Field>
          <Field
            label={t('LDAP password')}
            hint={editing === 'new'
              ? undefined
              : t('Stored encrypted. Leave empty to keep the current key.')}
          >
            <TextInput type="password" bind:value={form.ldapBindPassword} />
          </Field>
          <Field label={t('User filter')} hint={'(uid={username})'}>
            <TextInput bind:value={form.ldapUserSearchFilter} />
          </Field>
          <Toggle
            label={t('Use StartTLS')}
            hint={t(
              'Upgrades a plain ldap:// connection to TLS. Not needed for ldaps://, which is already encrypted.'
            )}
            checked={form.ldapTlsEnabled}
            onchange={(value) => (form.ldapTlsEnabled = value)}
          />
          <Field
            label={t('CA certificate')}
            hint={t(
              'The certificate of the authority that signed the directory certificate, in PEM. Leave empty to trust the system authorities.'
            )}
          >
            <Textarea bind:value={form.ldapTlsCaCert} rows={5} />
          </Field>
        {/if}

        {#if editing === 'new' && (form.type === 'oidc' || form.type === 'saml')}
          <p class="mb-4 text-sm text-text-muted">
            {t('The addresses to enter at the provider appear here after saving.')}
          </p>
        {:else if editing}
          {#each addressesOf(form.type, editing) as [name, address] (name)}
            <div class="mb-4" data-component="ProviderAddress">
              <p class="mb-1 text-sm font-medium">{name}</p>
              <div class="flex flex-wrap items-center gap-2">
                <bdi dir="ltr" class="break-all rounded bg-surface px-3 py-2 font-mono text-sm">
                  {address}
                </bdi>
                <CopyButton text={address} />
              </div>
            </div>
          {/each}
        {/if}

        <Toggle
          label={t('Enabled')}
          hint={t('Enable this provider')}
          checked={form.isEnabled}
          onchange={(value) => (form.isEnabled = value)}
        />
        <Toggle
          label={t('Allow signup')}
          checked={form.allowSignup}
          onchange={(value) => (form.allowSignup = value)}
        />
        <Toggle
          label={t('Group sync')}
          checked={form.groupSync}
          onchange={(value) => (form.groupSync = value)}
        />
        {#if form.groupSync}
          <Field label={t('Group claim')}>
            <TextInput bind:value={form.groupClaimName} placeholder="groups" />
          </Field>
        {/if}
        <Field
          label={t('Stable claim for matching')}
          hint={t(
            'A claim the provider never changes for a person and that people cannot edit themselves, for example employeeNumber. If both the identifier and the email change at the provider, sign-in still finds the right member by it. Empty means matching by identifier and email only.'
          )}
        >
          <TextInput bind:value={form.matchClaimName} placeholder="employeeNumber" />
        </Field>

        <div class="flex gap-2">
          <Button type="submit" disabled={busy === 'save'}>
            {busy === 'save' ? t('Loading...') : t('Save')}
          </Button>
          <Button variant="quiet" onclick={() => (editing = null)}>{t('Cancel')}</Button>
        </div>
      </Panel>
    </form>
  {:else}
    <div class="mb-4">
      <Button onclick={() => begin()}>{t('Add SSO provider')}</Button>
    </div>
  {/if}

  <div class="mb-8 card-soft overflow-x-auto rounded-md border border-border bg-surface-raised">
    <table data-component="ProviderTable" class="w-full text-start text-sm">
      <thead class="border-b border-border text-text-muted">
        <tr>
          <th class="p-3 font-medium">{t('Provider name')}</th>
          <th class="p-3 font-medium">{t('Type')}</th>
          <th class="p-3 font-medium">{t('Status')}</th>
          <th class="p-3"></th>
        </tr>
      </thead>
      <tbody>
        {#each data.providers as provider (provider.id)}
          <tr class="border-b border-border last:border-0">
            <td class="p-3 font-medium">{provider.name}</td>
            <td class="p-3 uppercase text-text-muted">{provider.type}</td>
            <td class="p-3 text-text-muted">
              {provider.isEnabled ? t('Enabled') : t('Disabled')}
            </td>
            <td class="p-3 text-end">
              <span class="inline-flex flex-wrap items-center justify-end gap-2">
                <Button variant="quiet" onclick={() => begin(provider)}>{t('Edit')}</Button>
                <Confirm
                  label={t('Delete')}
                  question={t('Delete this SSO provider?')}
                  disabled={busy === provider.id}
                  onconfirm={() => act(provider.id, () => deleteProvider(provider.id))}
                />
              </span>
            </td>
          </tr>
        {:else}
          <tr>
            <td class="p-6 text-center text-text-muted" colspan="4">
              {t('No SSO providers found.')}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <h2 class="mb-4 text-xl font-semibold">{t('SCIM provisioning')}</h2>

  <Panel>
    <Toggle
      checked={data.settings.isScimEnabled}
      label={t('Enable SCIM')}
      hint={t(
        'Users and groups will come from your identity provider over SCIM, without manual work.'
      )}
      disabled={busy === 'scim'}
      onchange={(checked) => setScim(checked)}
    />

    <p class="mb-1 text-sm font-medium">{t('SCIM endpoint URL')}</p>
    <p class="mb-2 text-xs text-text-muted">
      {t('Enter this address at your identity provider, and it will send users and groups here.')}
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <span class="break-all rounded bg-surface px-3 py-2 font-mono text-sm">{scimUrl}</span>
      <CopyButton text={scimUrl} />
    </div>
  </Panel>

  <h2 class="mb-4 mt-8 text-xl font-semibold">{t('SCIM tokens')}</h2>
  <p class="mb-4 text-sm text-text-muted">
    {t('A group tied to SCIM or to an SSO provider takes its members from there.')}
  </p>

  {#if created}
    <Panel
      title={t('Created SCIM token')}
      hint={t('{{credential}}: copy it now, it is shown only once.', {
        credential: t('SCIM token')
      })}
    >
      <p class="mb-3 break-all rounded bg-surface px-3 py-2 font-mono text-sm">{created.token}</p>
      <div class="flex gap-2">
        <CopyButton text={created?.token ?? ''} />
        <Button variant="quiet" onclick={() => (created = null)}>{t('Close')}</Button>
      </div>
    </Panel>
  {/if}

  <form onsubmit={makeToken}>
    <Panel title={t('Create token')}>
      <Field label={t('Name')}>
        <TextInput bind:value={tokenName} placeholder={t('What the token is for')} />
      </Field>
      <Button type="submit" disabled={busy === 'token'}>
        {busy === 'token' ? t('Loading...') : t('Create')}
      </Button>
    </Panel>
  </form>

  <div class="card-soft overflow-x-auto rounded-md border border-border bg-surface-raised">
    <table data-component="ScimTokenTable" class="w-full text-start text-sm">
      <thead class="border-b border-border text-text-muted">
        <tr>
          <th class="p-3 font-medium">{t('Name')}</th>
          <th class="p-3 font-medium">{t('Token')}</th>
          <th class="p-3 font-medium">{t('Last used')}</th>
          <th class="p-3"></th>
        </tr>
      </thead>
      <tbody>
        {#each data.tokens as token (token.id)}
          <tr class="border-b border-border last:border-0">
            <td class="p-3">
              {#if renaming === token.id}
                <form class="flex gap-2" onsubmit={(event) => rename(event, token.id)}>
                  <TextInput bind:value={newName} />
                  <Button type="submit" disabled={busy === token.id}>{t('Save')}</Button>
                  <Button variant="quiet" onclick={() => (renaming = null)}>{t('Cancel')}</Button>
                </form>
              {:else}
                <span class="font-medium">{token.name}</span>
              {/if}
            </td>
            <td class="p-3 font-mono text-text-muted"><bdi dir="ltr">…{token.lastFour}</bdi></td>
            <td class="p-3 text-text-muted">{when(token.lastUsedAt)}</td>
            <td class="p-3 text-end">
              <span class="inline-flex flex-wrap items-center justify-end gap-2">
                <Button
                  variant="quiet"
                  onclick={() => {
                    renaming = token.id;
                    newName = token.name;
                  }}
                >
                  {t('Rename')}
                </Button>
                <Confirm
                  label={t('Revoke')}
                  question={t(
                    'There is no way to undo this. Changes sent with this token will be refused.'
                  )}
                  disabled={busy === token.id}
                  onconfirm={() => act(token.id, () => revokeScimToken(token.id))}
                />
              </span>
            </td>
          </tr>
        {:else}
          <tr>
            <td class="p-6 text-center text-text-muted" colspan="4">{t('No tokens found')}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</section>
