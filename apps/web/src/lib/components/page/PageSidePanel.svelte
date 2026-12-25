<script lang="ts">
  import { invalidateAll } from '$app/navigation';
  import { IconX } from '@tabler/icons-svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import DocumentToc from './DocumentToc.svelte';
  import LabelChip from './LabelChip.svelte';
  import PageComments from './PageComments.svelte';
  import IconButton from '$lib/components/ui/IconButton.svelte';
  import Notice from '$lib/components/ui/Notice.svelte';
  import Select from '$lib/components/ui/Select.svelte';
  import TextInput from '$lib/components/ui/TextInput.svelte';
  import { errorText } from '$lib/api/failure';
  import { attachLabels, detachLabel, type Label } from '$lib/features/page/services/labels';
  import { getVersion, type Version } from '$lib/features/page/services/history';
  import { plainText } from '$lib/features/page/document';
  import { VERIFICATION_TYPES } from '$lib/features/verification/services/verifications';
  import {
    createShare,
    revokeShare,
    updateShare,
    type Share
  } from '$lib/features/share/services/share';
  import {
    PERIOD_UNITS,
    configureVerification,
    markObsolete,
    rejectApproval,
    removeVerification,
    submitForApproval,
    updateVerification,
    verifyPage,
    type VerificationInfo
  } from '$lib/features/verification/services/page';
  import { backlinksOf, type Backlink } from '$lib/features/page/services/backlinks';
  import type { Comment } from '$lib/features/page/services/comments';
  import type { PagePermission, PermissionInfo } from '$lib/features/page/services/permissions';
  import {
    addPermission,
    listPermissions,
    removePermission,
    removeRestriction,
    restrictPage,
    updatePermission
  } from '$lib/features/page/services/permissions';
  import { spaceMembers, type SpaceMember } from '$lib/features/space/services/spaces';
  import { locale } from '$lib/stores/i18n.svelte';

  type Props = {
    pageId: string;
    spaceId: string;
    versions: Version[];
    labels: Label[];
    backlinkCount: number;
    permission: PermissionInfo | null;
    verification: VerificationInfo | null;
    share: Share | null;
    spaceSlug: string;
    stats?: { words: number; characters: number } | null;
    createdAt?: string | null;
    updatedAt?: string | null;
    comments: Comment[];
    content?: unknown;
    canComment?: boolean;
    userId?: string;
    want?: string | null;
    highlight?: string | null;
    onclose: () => void;
  };
  const {
    pageId,
    spaceId,
    versions,
    labels,
    backlinkCount,
    permission,
    verification,
    share,
    spaceSlug,
    stats,
    createdAt = null,
    updatedAt = null,
    comments,
    content = null,
    canComment = true,
    userId,
    want = null,
    highlight = null,
    onclose
  }: Props = $props();

  const t = $derived(locale.t);

  const STATUS_LABELS: Record<string, string> = {
    pending: 'Pending',
    pending_approval: 'In approval',
    verified: 'Verified',
    rejected: 'Approval rejected',
    expiring: 'Expiring',
    expired: 'Expired',
    obsolete: 'Obsolete'
  };

  type Tab = 'comments' | 'toc' | 'history' | 'labels' | 'links' | 'access' | 'check' | 'stats';

  const TABS: Tab[] = ['comments', 'toc', 'history', 'labels', 'links', 'access', 'check', 'stats'];

  let tab = $state<Tab>('comments');

  $effect(() => {
    const wanted = TABS.find((one) => one === want);
    if (!wanted) return;
    tab = wanted;
  });

  const when = $derived((value: string | null) =>
    value
      ? new Intl.DateTimeFormat(locale.current, {
          dateStyle: 'medium',
          timeStyle: 'short'
        }).format(new Date(value))
      : '—'
  );
  let busy = $state(false);
  let failure = $state<string | null>(null);
  let newLabel = $state('');
  let preview = $state<{ version: number; text: string } | null>(null);

  const ROLES = [
    { value: 'writer', label: 'Can edit' },
    { value: 'reader', label: 'Can view' }
  ];

  let granted = $state<PagePermission[] | null>(null);
  let candidates = $state<SpaceMember[] | null>(null);
  let chosen = $state('');
  let role = $state('reader');

  $effect(() => {
    if (tab !== 'check' || candidates !== null) return;
    void act(async () => {
      candidates = await spaceMembers(spaceId);
    });
  });

  let backlinks = $state<Backlink[]>([]);
  let linksAsked = $state(false);
  let linksLoading = $state(false);

  $effect(() => {
    void pageId;
    backlinks = [];
    linksAsked = false;
    linksLoading = false;
  });

  $effect(() => {
    if (tab !== 'links' || linksAsked) return;
    linksAsked = true;
    linksLoading = true;
    const wanted = pageId;
    void (async () => {
      try {
        backlinks = await backlinksOf(wanted);
      } catch (error) {
        failure = errorText(error, t);
      } finally {
        linksLoading = false;
      }
    })();
  });

  $effect(() => {
    if (tab !== 'access' || !permission?.hasDirectRestriction || granted !== null) return;
    granted = [];
    void act(async () => {
      const [rows, members] = await Promise.all([listPermissions(pageId), spaceMembers(spaceId)]);
      granted = rows;
      candidates = members;
    });
  });

  async function act(action: () => Promise<unknown>) {
    busy = true;
    failure = null;
    try {
      await action();
    } catch (error) {
      failure = errorText(error, t);
    } finally {
      busy = false;
    }
  }

  const showVersion = (version: Version) =>
    act(async () => {
      const body = await getVersion(version.id);
      preview = { version: body.version, text: plainText(body.content) };
    });

  const addLabel = (event: SubmitEvent) => {
    event.preventDefault();
    if (!newLabel.trim()) return;
    return act(async () => {
      await attachLabels(pageId, [newLabel.trim()]);
      newLabel = '';
      await invalidateAll();
    });
  };

  const toggleRestriction = () =>
    act(async () => {
      await (permission?.hasDirectRestriction ? removeRestriction(pageId) : restrictPage(pageId));
      granted = null;
      await invalidateAll();
    });

  const grant = (event: SubmitEvent) => {
    event.preventDefault();
    if (!chosen) return;
    return act(async () => {
      await addPermission({ pageId, role, userIds: [chosen] });
      chosen = '';
      granted = await listPermissions(pageId);
    });
  };

  const revoke = (userId: string) =>
    act(async () => {
      await removePermission({ pageId, userIds: [userId] });
      granted = await listPermissions(pageId);
    });

  const changeRole = (one: PagePermission, next: string) =>
    act(async () => {
      await updatePermission({
        pageId,
        role: next,
        userId: one.userId ?? undefined,
        groupId: one.groupId ?? undefined
      });
      granted = await listPermissions(pageId);
    });

  const dropLabel = (labelId: string) =>
    act(async () => {
      await detachLabel(pageId, labelId);
      await invalidateAll();
    });

  let periodAmount = $state(1);
  let periodUnit = $state('year');
  let rejectComment = $state('');
  let verifierIds = $state<string[]>([]);
  let verificationType = $state('expiring');
  let confirmNow = $state(false);

  const configure = () =>
    act(async () => {
      await configureVerification({
        pageId,
        periodAmount,
        periodUnit,
        verifierIds,
        type: verificationType,
        confirmed: verificationType !== 'qms' && confirmNow
      });
      await invalidateAll();
    });

  let retuning = $state(false);

  function startRetuning() {
    if (verification?.configured) {
      periodAmount = verification.periodAmount ?? periodAmount;
      periodUnit = verification.periodUnit ?? periodUnit;
      verifierIds = (verification.verifiers ?? []).map((one) => one.userId);
    }
    retuning = true;
  }

  const retune = () =>
    act(async () => {
      await updateVerification({
        pageId,
        periodAmount,
        periodUnit,
        verifierIds: verifierIds.length > 0 ? verifierIds : undefined
      });
      retuning = false;
      await invalidateAll();
    });

  const runVerification = (action: () => Promise<unknown>) =>
    act(async () => {
      await action();
      await invalidateAll();
    });

  const toggleShare = () =>
    act(async () => {
      await (share ? revokeShare(pageId) : createShare({ pageId }));
      await invalidateAll();
    });

  const changeShare = (values: { includeSubPages?: boolean; searchIndexing?: boolean }) =>
    act(async () => {
      if (!share) return;
      await updateShare(share.id, values);
      await invalidateAll();
    });
</script>

<aside
  data-component="PageSidePanel"
  class="fixed bottom-0 right-0 top-header z-30 w-full overflow-y-auto bg-surface-muted p-4 sm:w-aside print:hidden"
>
  <div class="mb-2 flex justify-end">
    <IconButton icon={IconX} label={t('Close')} onclick={onclose} />
  </div>

  <nav class="mb-4 flex flex-wrap gap-1 text-sm">
    {#each [['comments', t('Comments')], ['toc', t('Table of contents')], ['history', t('Page history')], ['labels', t('Labels')], ['links', backlinkCount > 0 ? `${t('Backlinks')} (${backlinkCount})` : t('Backlinks')], ['access', t('Access')], ['check', t('Page verification')], ['stats', t('Stats')]] as [key, title] (key)}
      <button
        class="rounded px-2 py-1 hover:bg-surface"
        class:bg-surface={tab === key}
        class:font-medium={tab === key}
        type="button"
        onclick={() => {
          tab = key as typeof tab;
          preview = null;
        }}
      >
        {title}
      </button>
    {/each}
  </nav>

  {#if failure}<Notice message={failure} />{/if}

  {#if tab === 'comments'}
    <PageComments {pageId} {comments} {userId} {spaceId} {canComment} {highlight} bare />
  {:else if tab === 'toc'}
    <DocumentToc {content} body={() => document.querySelector<HTMLElement>('.tiptap')} />
  {:else if tab === 'history'}
    <ul class="space-y-1 text-sm">
      {#each versions as version (version.id)}
        <li>
          <button
            class="w-full rounded px-2 py-1 text-left hover:bg-surface"
            type="button"
            disabled={busy}
            onclick={() => showVersion(version)}
          >
            <span class="font-medium">#{version.version}</span>
            <span class="block text-xs text-text-muted">
              {new Date(version.createdAt).toLocaleString(locale.current)}
            </span>
          </button>
        </li>
      {:else}
        <li class="px-2 text-text-muted">{t('No page history saved yet.')}</li>
      {/each}
    </ul>

    {#if preview}
      <div class="mt-4 rounded border border-border bg-surface p-3">
        <p class="mb-2 text-xs text-text-muted">#{preview.version}</p>
        <p class="whitespace-pre-wrap text-sm">{preview.text}</p>
      </div>
    {/if}
  {:else if tab === 'labels'}
    <ul class="mb-3 flex flex-wrap gap-1">
      {#each labels as label (label.id)}
        <li>
          <LabelChip
            name={label.name}
            href="/labels/{encodeURIComponent(label.name)}"
            onremove={() => dropLabel(label.id)}
            removeLabel={t('Remove')}
          />
        </li>
      {:else}
        <li class="text-sm text-text-muted">{t('No labels yet')}</li>
      {/each}
    </ul>
    <form class="flex gap-2" onsubmit={addLabel}>
      <div class="flex-1"><TextInput bind:value={newLabel} placeholder={t('Add label')} /></div>
      <Button type="submit" disabled={busy}>{t('Add')}</Button>
    </form>
  {:else if tab === 'links'}
    {#if linksLoading}
      <p class="px-2 text-sm text-text-muted">{t('Loading...')}</p>
    {/if}
    <ul class="space-y-1 text-sm">
      {#each backlinks as link (link.id)}
        <li>
          <a
            class="block truncate rounded px-2 py-1 hover:bg-surface"
            href="/s/{spaceSlug}/p/{link.slugId}"
          >
            {link.title ?? t('Untitled')}
          </a>
        </li>
      {:else}
        {#if !linksLoading}
          <li class="px-2 text-text-muted">{t('No pages link here yet.')}</li>
        {/if}
      {/each}
    </ul>
  {:else if tab === 'check'}
    <div class="space-y-3 text-sm">
      {#if !verification}
        <p class="text-text-muted">{t('Loading...')}</p>
      {:else if !verification.configured}
        <p class="text-text-muted">{t('No approval has been requested yet.')}</p>
        {#if verification.canManage}
          <label class="block">
            <span class="mb-1 block text-xs text-text-muted">{t('Type')}</span>
            <select
              class="w-full rounded border border-border-input bg-surface px-2 py-1 text-sm text-text outline-none focus:border-accent"
              bind:value={verificationType}
            >
              {#each VERIFICATION_TYPES as one (one.value)}
                <option value={one.value}>{t(one.label)}</option>
              {/each}
            </select>
            <span class="mt-1 block text-xs text-text-muted">
              {verificationType === 'qms'
                ? t('Draft, then approval by the named people, then obsolete.')
                : t('Verifiers re-confirm this page on a schedule.')}
            </span>
          </label>

          <div class="flex items-end gap-2">
            <label class="w-16">
              <span class="mb-1 block text-xs text-text-muted">{t('Number')}</span>
              <input
                class="w-full rounded border border-border-input bg-surface px-2 py-1 text-sm text-text outline-none focus:border-accent"
                type="number"
                min="1"
                bind:value={periodAmount}
              />
            </label>
            <label class="flex-1">
              <span class="mb-1 block text-xs text-text-muted">{t('Period')}</span>
              <select
                class="w-full rounded border border-border-input bg-surface px-2 py-1 text-sm text-text outline-none focus:border-accent"
                bind:value={periodUnit}
              >
                {#each PERIOD_UNITS as one (one.value)}
                  <option value={one.value}>{t(one.label)}</option>
                {/each}
              </select>
            </label>
          </div>
          <label class="block">
            <span class="mb-1 block text-xs text-text-muted">{t('Verifiers')}</span>
            <select
              class="w-full rounded border border-border-input bg-surface px-2 py-1 text-sm text-text outline-none focus:border-accent"
              multiple
              size="4"
              bind:value={verifierIds}
            >
              {#each candidates ?? [] as person (person.id)}
                <option value={person.id}>{person.name ?? person.email}</option>
              {/each}
            </select>
          </label>
          {#if verificationType !== 'qms'}
            <label class="flex items-center gap-2">
              <input type="checkbox" bind:checked={confirmNow} />
              <span class="text-xs text-text-muted">{t('Mark as verified right away')}</span>
            </label>
          {/if}
          <Button disabled={busy || verifierIds.length === 0} onclick={configure}>
            {t('Set up verification')}
          </Button>
        {/if}
      {:else}
        <p>
          <span class="font-medium">{t('Status')}:</span>
          {t(STATUS_LABELS[verification.status ?? ''] ?? verification.status ?? '')}
        </p>
        {#if verification.expiresAt}
          <p class="text-text-muted">
            {t('Expires')}: {new Date(verification.expiresAt).toLocaleDateString(locale.current)}
          </p>
        {/if}
        {#if verification.rejectionComment}
          <p class="text-text-muted">{verification.rejectionComment}</p>
        {/if}

        <div class="flex flex-wrap gap-2">
          {#if verification.canVerify}
            <Button disabled={busy} onclick={() => runVerification(() => verifyPage(pageId))}>
              {t('Verify')}
            </Button>
          {/if}
          {#if verification.canSubmit}
            <Button
              variant="quiet"
              disabled={busy}
              onclick={() => runVerification(() => submitForApproval(pageId))}
            >
              {t('Submit for approval')}
            </Button>
          {/if}
          {#if verification.canVerify}
            <Button
              variant="quiet"
              disabled={busy}
              onclick={() =>
                runVerification(() => rejectApproval(pageId, rejectComment || undefined))}
            >
              {t('Reject')}
            </Button>
          {/if}
          {#if verification.canManage}
            <Button
              variant="quiet"
              disabled={busy}
              onclick={() => (retuning ? (retuning = false) : startRetuning())}
            >
              {t('Edit')}
            </Button>
            <Button
              variant="quiet"
              disabled={busy}
              onclick={() => runVerification(() => markObsolete(pageId))}
            >
              {t('Mark obsolete')}
            </Button>
            <Button
              variant="quiet"
              disabled={busy}
              onclick={() => runVerification(() => removeVerification(pageId))}
            >
              {t('Remove verification')}
            </Button>
          {/if}
        </div>

        {#if verification.canVerify}
          <input
            class="w-full rounded border border-border-input bg-surface px-2 py-1 text-sm text-text outline-none focus:border-accent"
            bind:value={rejectComment}
            placeholder={t('Reason for returning this document...')}
          />
        {/if}

        {#if retuning && verification.canManage}
          <div class="space-y-2 border-t border-border pt-3">
            <div class="flex items-end gap-2">
              <label class="w-16">
                <span class="mb-1 block text-xs text-text-muted">{t('Number')}</span>
                <input
                  class="w-full rounded border border-border-input bg-surface px-2 py-1 text-sm text-text outline-none focus:border-accent"
                  type="number"
                  min="1"
                  bind:value={periodAmount}
                />
              </label>
              <label class="flex-1">
                <span class="mb-1 block text-xs text-text-muted">{t('Period')}</span>
                <select
                  class="w-full rounded border border-border-input bg-surface px-2 py-1 text-sm text-text outline-none focus:border-accent"
                  bind:value={periodUnit}
                >
                  {#each PERIOD_UNITS as one (one.value)}
                    <option value={one.value}>{t(one.label)}</option>
                  {/each}
                </select>
              </label>
            </div>
            <label class="block">
              <span class="mb-1 block text-xs text-text-muted">{t('Verifiers')}</span>
              <select
                class="w-full rounded border border-border-input bg-surface px-2 py-1 text-sm text-text outline-none focus:border-accent"
                multiple
                size="4"
                bind:value={verifierIds}
              >
                {#each candidates ?? [] as person (person.id)}
                  <option value={person.id}>{person.name ?? person.email}</option>
                {/each}
              </select>
            </label>
            <Button disabled={busy} onclick={retune}>{t('Save')}</Button>
          </div>
        {/if}
      {/if}
    </div>
  {:else if tab === 'stats'}
    <dl data-component="PageStats" class="space-y-2 text-sm">
      <div class="flex justify-between gap-3">
        <dt class="text-text-muted">{t('Word count')}</dt>
        <dd>{stats ? stats.words : '—'}</dd>
      </div>
      <div class="flex justify-between gap-3">
        <dt class="text-text-muted">{t('Characters')}</dt>
        <dd>{stats ? stats.characters : '—'}</dd>
      </div>
      <div class="flex justify-between gap-3">
        <dt class="text-text-muted">{t('Created')}</dt>
        <dd>{when(createdAt)}</dd>
      </div>
      <div class="flex justify-between gap-3">
        <dt class="text-text-muted">{t('Last updated')}</dt>
        <dd>{when(updatedAt)}</dd>
      </div>
    </dl>
  {:else}
    <div class="space-y-4 text-sm">
      <div>
        <p class="mb-1 font-medium">{t('Page permissions')}</p>
        <p class="mb-2 text-xs text-text-muted">
          {#if permission === null}
            {t('Something went wrong')}
          {:else if permission.hasDirectRestriction}
            {t('Only people listed below can access this page')}
          {:else if permission.hasInheritedRestriction}
            {t('Inherits restrictions from ancestor page')}
          {:else}
            {t('Everyone in this space can access')}
          {/if}
        </p>
        {#if permission?.userAccess.canManage}
          <Button variant="quiet" disabled={busy} onclick={toggleRestriction}>
            {permission.hasDirectRestriction ? t('Open') : t('Restricted')}
          </Button>
        {/if}

        {#if permission?.hasDirectRestriction}
          <ul class="mt-3 space-y-1">
            {#each granted ?? [] as one (one.id)}
              <li class="flex items-start justify-between gap-2">
                <span class="min-w-0">
                  <span class="block truncate">{one.name ?? one.email ?? t('Unknown')}</span>
                  {#if permission.userAccess.canManage}
                    <span class="mt-1 block">
                      <Select
                        compact
                        value={one.role}
                        options={ROLES.map((role) => ({
                          value: role.value,
                          label: t(role.label)
                        }))}
                        disabled={busy}
                        label={t('Access')}
                        onchange={(next) => changeRole(one, next)}
                      />
                    </span>
                  {:else}
                    <span class="block text-xs text-text-muted">
                      {t(one.role === 'writer' ? 'Can edit' : 'Can view')}
                    </span>
                  {/if}
                </span>
                {#if permission.userAccess.canManage && one.userId}
                  <button
                    class="shrink-0 text-xs text-text-muted hover:text-text"
                    type="button"
                    disabled={busy}
                    onclick={() => revoke(one.userId as string)}
                  >
                    {t('Remove')}
                  </button>
                {/if}
              </li>
            {:else}
              <li class="text-xs text-text-muted">{t('No user found')}</li>
            {/each}
          </ul>

          {#if permission.userAccess.canManage}
            <form class="mt-3 space-y-2" onsubmit={grant}>
              <select
                class="w-full rounded border border-border bg-surface px-2 py-1 text-sm"
                bind:value={chosen}
                aria-label={t('Add members')}
              >
                <option value="">{t('Add members')}</option>
                {#each (candidates ?? []).filter((one) => !(granted ?? []).some((row) => row.userId === one.id)) as member (member.id)}
                  <option value={member.id}>{member.name ?? member.email}</option>
                {/each}
              </select>
              <div class="flex gap-2">
                <select
                  class="flex-1 rounded border border-border bg-surface px-2 py-1 text-sm"
                  bind:value={role}
                  aria-label={t('Access')}
                >
                  {#each ROLES as one (one.value)}
                    <option value={one.value}>{t(one.label)}</option>
                  {/each}
                </select>
                <Button type="submit" disabled={busy || !chosen}>{t('Add')}</Button>
              </div>
            </form>
          {/if}
        {/if}
      </div>

      <div>
        <p class="mb-1 font-medium">{t('Share to web')}</p>
        {#if share}
          <p class="mb-1 break-all rounded bg-surface px-2 py-1 text-xs">/share/{share.key}</p>
          <p class="mb-2 text-xs text-text-muted">
            {t('Anyone with the link can view this page')}
          </p>
          {#if permission?.userAccess.canManage}
            <label class="mb-1 flex items-start gap-2 text-xs">
              <input
                type="checkbox"
                checked={share.includeSubPages}
                disabled={busy}
                onchange={(event) =>
                  changeShare({
                    includeSubPages: (event.currentTarget as HTMLInputElement).checked
                  })}
              />
              <span>{t('Include sub-pages')}</span>
            </label>
            <label class="mb-2 flex items-start gap-2 text-xs">
              <input
                type="checkbox"
                checked={share.searchIndexing ?? false}
                disabled={busy}
                onchange={(event) =>
                  changeShare({
                    searchIndexing: (event.currentTarget as HTMLInputElement).checked
                  })}
              />
              <span>{t('Allow search engines to index page')}</span>
            </label>
          {/if}
        {:else}
          <p class="mb-2 text-xs text-text-muted">{t('No shared pages')}</p>
        {/if}
        {#if permission?.userAccess.canManage}
          <Button variant="quiet" disabled={busy} onclick={toggleShare}>
            {share ? t('Delete share') : t('Share')}
          </Button>
        {/if}
      </div>
    </div>
  {/if}
</aside>
