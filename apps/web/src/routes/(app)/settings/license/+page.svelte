<script lang="ts">
  import type { Snippet } from 'svelte';
  import { invalidateAll } from '$app/navigation';
  import { ApiError, errorText } from '$lib/api/failure';
  import Button from '$lib/components/ui/Button.svelte';
  import CopyButton from '$lib/components/ui/CopyButton.svelte';
  import Notice from '$lib/components/ui/Notice.svelte';
  import Panel from '$lib/components/ui/Panel.svelte';
  import {
    graceText,
    installLicense,
    isLocked,
    recheckLicense
  } from '$lib/features/workspace/services/license';
  import { locale } from '$lib/stores/i18n.svelte';
  import type { PageData } from './$types';

  type Props = { data: PageData };
  const { data }: Props = $props();

  const t = $derived(locale.t);

  const newer = $derived.by(() => {
    const { currentVersion, latestVersion } = data.version ?? {};
    return latestVersion === currentVersion ? null : latestVersion;
  });

  const status = $derived(data.license);
  const license = $derived(status?.license ?? null);
  const locked = $derived(isLocked(status));
  const role = $derived(data.session?.user.role);
  const isOwner = $derived(role === 'owner');

  let picker: HTMLInputElement | undefined = $state();
  let busy = $state(false);
  let failure = $state<string | null>(null);
  let installed = $state(false);

  function reasonText(code: unknown): string {
    switch (code) {
      case 'missing':
        return t('No license file is installed');
      case 'malformed':
        return t('This is not a license file, or it is damaged');
      case 'bad_signature':
        return t('The signature of the license does not match');
      case 'unknown_key':
        return t('This version does not know the key the license is signed with');
      case 'wrong_product':
        return t('The license is issued for another product');
      case 'not_yet_valid':
        return t('The license is not valid yet');
      case 'expired':
        return t('The license has expired');
      case 'wrong_instance':
        return t('The license is issued for another installation');
      case 'revoked':
        return t('The license has been revoked');
      case 'online_check_overdue':
        return t('The license server has not answered for too long');
      default:
        return t('error.license.invalid');
    }
  }

  const summary = $derived.by(() => {
    if (!status) return null;
    if (status.devBuild) return t('This build does not check the license');
    if (locked) return reasonText(status.reason);
    if (status.overSeats)
      return t(
        'The active members exceed the license, so the wiki is read-only. Deactivate members or install a larger license'
      );
    return graceText(status, t) ?? t('The license is valid');
  });

  const contact = $derived.by(() => {
    if (!license) return null;
    return license.onlineCheckDays === null
      ? t('The license is checked on this server, nothing is sent outside')
      : t(
          'Once a day the server sends the license, the installation ID, an activation key, the number of members and the version to the license server'
        );
  });

  function day(value: string): string {
    return new Intl.DateTimeFormat(locale.current, { dateStyle: 'medium' }).format(new Date(value));
  }

  async function run(action: () => Promise<unknown>): Promise<boolean> {
    busy = true;
    failure = null;
    installed = false;
    try {
      await action();
      await invalidateAll();
      return true;
    } catch (error) {
      failure =
        error instanceof ApiError && error.code === 'error.license.invalid'
          ? reasonText(error.params.reason)
          : errorText(error, t);
      return false;
    } finally {
      busy = false;
    }
  }

  async function choose(event: Event) {
    const file = (event.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    installed = await run(() => installLicense(file));
    if (picker) picker.value = '';
  }

  const features = [
    'AI Integration (Chat, Search & Assistant)',
    'MCP Support',
    'SSO (SAML, OIDC, LDAP)',
    'SCIM provisioning',
    'Two-factor authentication',
    'Page-level Permissions',
    'Page Verification & Approval Workflow',
    'Audit log',
    'Enterprise Controls',
    'API keys',
    'Full-text Search in Attachments (PDF, DOCX)',
    'Resolve Comments',
    'Confluence Import',
    'PDF & DOCX Import',
    'Bases',
    'Kanban',
    'Templates'
  ];
</script>

<svelte:head><title>{t('License')} · Tessera</title></svelte:head>

<section data-route="settings-license">
  <h1 class="mb-6 text-2xl font-semibold">{t('License')}</h1>

  {#if summary}
    <Panel title={summary}>
      {#if locked}
        <p class="mb-4 text-sm text-text-muted">
          {isOwner
            ? t('The wiki is closed until a valid license is installed')
            : t('The wiki is closed. Ask the workspace owner to install a valid license')}
        </p>
      {/if}
      {#if failure}<Notice message={failure} />{/if}
      {#if installed}<Notice tone="info" message={t('The license is installed')} />{/if}
      {#if status?.onlineError}
        <Notice
          tone="info"
          message={t('The last check with the license server failed: {{reason}}', {
            reason: status.onlineError
          })}
        />
      {/if}
      {#if status && !status.devBuild && (isOwner || role === 'admin')}
        <div class="flex flex-wrap gap-2">
          {#if isOwner}
            <input
              bind:this={picker}
              class="hidden"
              type="file"
              accept=".json,application/json"
              onchange={choose}
            />
            <Button disabled={busy} onclick={() => picker?.click()}>
              {t('Upload license file')}
            </Button>
          {/if}
          <Button variant="quiet" disabled={busy} onclick={() => run(recheckLicense)}>
            {t('Check now')}
          </Button>
        </div>
      {/if}
    </Panel>
  {/if}

  <dl class="mb-4 grid gap-4 sm:grid-cols-2">
    {#if license}
      {@render fact(t('Licensed to'), customer)}
      {@render fact(t('Valid until'), term)}
    {/if}
    {@render fact(t('Members'), members)}
    {@render fact(t('Workspace ID'), identifier)}
    {#if status?.instance && !status.devBuild}
      {@render fact(t('Installation ID'), instance, 'sm:col-span-2')}
    {/if}
    {#if data.version}{@render fact(t('Version'), release, 'sm:col-span-2')}{/if}
  </dl>

  {#if contact}<p class="mb-4 text-sm text-text-muted">{contact}</p>{/if}

  <Panel>
    <ul class="space-y-1 text-sm">
      {#each features as feature (feature)}
        <li class="flex gap-2">
          <span aria-hidden="true" class="text-accent">✓</span>
          {t(feature)}
        </li>
      {/each}
    </ul>
  </Panel>
</section>

{#snippet fact(name: string, value: Snippet, place = '')}
  <div class="card-soft rounded-md border border-border bg-surface-raised p-5 {place}">
    <dt class="text-xs font-bold uppercase tracking-wide text-text-muted">{name}</dt>
    <dd class="mt-1">{@render value()}</dd>
  </div>
{/snippet}

{#snippet copied(text: string)}
  <div class="flex items-start gap-2">
    <span class="min-w-0 break-all text-sm font-semibold">{text}</span>
    <CopyButton {text} />
  </div>
{/snippet}

{#snippet identifier()}{@render copied(data.workspace.id)}{/snippet}

{#snippet instance()}{@render copied(status?.instance ?? '')}{/snippet}

{#snippet customer()}
  <span class="break-words text-lg font-semibold">{license?.customer}</span>
{/snippet}

{#snippet term()}
  <span class="text-lg font-semibold">
    {license?.expiresAt ? day(license.expiresAt) : t('No expiration')}
  </span>
{/snippet}

{#snippet members()}
  <span class="text-lg font-semibold">
    {#if license && license.seats > 0}
      {t('{{used}} of {{total}}', { used: status?.activeMembers ?? 0, total: license.seats })}
    {:else}
      {data.workspace.memberCount ?? status?.activeMembers ?? '—'}
    {/if}
  </span>
{/snippet}

{#snippet release()}
  <span class="text-lg font-semibold">{data.version?.currentVersion}</span>
  {#if newer && data.version}
    <p class="mt-1 text-sm text-text-muted">
      {t('{{latestVersion}} is available', { latestVersion: newer })}
      <a class="ml-2 hover:underline" href={data.version.releaseUrl}>{t('Release notes')}</a>
    </p>
  {/if}
{/snippet}
