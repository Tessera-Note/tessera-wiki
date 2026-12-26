<script lang="ts">
  import { untrack } from 'svelte';
  import { goto, invalidateAll } from '$app/navigation';
  import { page } from '$app/state';
  import IconButton from '$lib/components/ui/IconButton.svelte';
  import {
    IconBell,
    IconBellOff,
    IconCheck,
    IconCopy,
    IconEdit,
    IconEye,
    IconFileExport,
    IconFolderSymlink,
    IconLayoutSidebarRight,
    IconMessage,
    IconLink,
    IconMoodSmile,
    IconPrinter,
    IconStar,
    IconStarFilled,
    IconTemplate,
    IconTrash,
    IconTrashX,
    IconX
  } from '@tabler/icons-svelte';
  import Notice from '$lib/components/ui/Notice.svelte';
  import Editor from '$lib/features/editor/Editor.svelte';
  import Breadcrumbs from '$lib/components/page/Breadcrumbs.svelte';
  import PageTitle from '$lib/components/page/PageTitle.svelte';
  import PagePresence from '$lib/components/page/PagePresence.svelte';
  import PageSidePanel from '$lib/components/page/PageSidePanel.svelte';
  import { ApiError } from '$lib/api/client';
  import { errorText } from '$lib/api/failure';
  import { editModeGate } from '$lib/features/page/edit-mode';
  import { wantsToolbar, wantsWidePage } from '$lib/features/user/services/profile';
  import { sidePanel } from '$lib/features/page/side-panel.svelte';
  import { addFavorite, removeFavorite } from '$lib/features/page/services/favorites';
  import EmojiPicker from '$lib/features/editor/EmojiPicker.svelte';
  import PageExport from '$lib/components/page/PageExport.svelte';
  import {
    deletePage,
    duplicatePage,
    movePageToSpace,
    unwatchPage,
    updatePage,
    watchPage
  } from '$lib/features/page/services/pages';
  import { onRealtime } from '$lib/features/realtime/socket';
  import { createTemplate } from '$lib/features/template/services/templates';
  import { downloadPdf, exportPagePdf, listFileTasks } from '$lib/features/page/services/pdf';
  import { textDirection } from '$lib/i18n/direction';
  import { locale } from '$lib/stores/i18n.svelte';
  import type { Present } from '$lib/features/editor/presence';
  import type { PageData } from './$types';

  type Props = { data: PageData };
  const { data }: Props = $props();

  const t = $derived(locale.t);
  const canEdit = $derived(data.page.canEdit !== false);

  const canComment = $derived(canEdit || data.space?.allowViewerComments === true);

  let editing = $state(false);
  const gate = editModeGate();

  $effect(() => {
    const decided = gate.decide(
      data.page.id,
      canEdit,
      data.session?.user.settings?.preferences?.pageEditMode ??
        data.session?.workspace.defaultPageEditMode
    );
    if (decided !== null) editing = decided;
  });

  const wide = $derived(wantsWidePage(data.session?.user.settings?.preferences));

  function caretColor(seed: string): string {
    let sum = 0;
    for (const one of seed) sum = (sum * 31 + one.charCodeAt(0)) % 360;
    const channel = (n: number): string => {
      const k = (n + sum / 30) % 12;
      const value = 0.55 - 0.315 * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return Math.round(value * 255)
        .toString(16)
        .padStart(2, '0');
    };
    return `#${channel(0)}${channel(8)}${channel(4)}`;
  }

  let stats = $state<{ words: number; characters: number } | null>(null);

  let present = $state<Present[]>([]);

  let busy = $state(false);
  let failure = $state<string | null>(null);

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

  let heading = $state<string | null>(null);
  let badge = $state<string | null>(null);
  $effect(() => {
    heading = data.page.title ?? null;
    badge = data.page.icon ?? null;
  });

  $effect(() => {
    return onRealtime((event) => {
      if (event.operation !== 'page:heading:updated') return;
      if (event.pageId !== data.page.id) return;
      heading = (event.title as string | null) ?? null;
      badge = (event.icon as string | null) ?? null;
    });
  });

  const rename = (title: string) =>
    act(async () => {
      await updatePage({
        pageId: data.page.id,
        title,
        expectedTitle: heading ?? ''
      });
      heading = title;
      await invalidateAll();
    });

  const toggleFavorite = () =>
    act(async () => {
      await (data.favorite ? removeFavorite(data.page.id) : addFavorite(data.page.id));
      await invalidateAll();
    });

  let watching = $state(false);
  $effect(() => {
    watching = data.watching?.isWatching ?? false;
  });

  const toggleWatch = () =>
    act(async () => {
      const status = data.watching?.isWatching
        ? await unwatchPage(data.page.id)
        : await watchPage(data.page.id);
      watching = status.isWatching;
      await invalidateAll();
    });

  const duplicate = () =>
    act(async () => {
      const copy = await duplicatePage(data.page.id);
      await goto(`/s/${data.space?.slug ?? ''}/p/${copy.slugId}`);
      await invalidateAll();
    });

  let moving = $state(false);

  const moveToSpace = (spaceId: string) =>
    act(async () => {
      await movePageToSpace(data.page.id, spaceId);
      moving = false;
      const target = data.spaces.find((one) => one.id === spaceId);
      await goto(`/s/${target?.slug ?? ''}/p/${data.page.slugId}`);
      await invalidateAll();
    });

  let exporting = $state(false);

  let choosing = $state(false);

  const setIcon = (icon: string) =>
    act(async () => {
      await updatePage({ pageId: data.page.id, icon });
      badge = icon;
      choosing = false;
      await invalidateAll();
    });

  const clearIcon = () =>
    act(async () => {
      await updatePage({ pageId: data.page.id, icon: '' });
      badge = null;
      choosing = false;
      await invalidateAll();
    });

  let savedTemplate = $state(false);
  let printing = $state(false);
  let cutExport = $state<{ included: number; total: number } | null>(null);

  const exportPdf = (includeChildren: boolean) =>
    act(async () => {
      printing = true;
      cutExport = null;
      try {
        const task = await exportPagePdf({ pageId: data.page.id, includeChildren });
        if (task.includedPages < task.totalPages) {
          cutExport = { included: task.includedPages, total: task.totalPages };
        }
        await waitForPdf(task.fileTaskId);
      } finally {
        printing = false;
      }
    });

  async function waitForPdf(fileTaskId: string): Promise<void> {
    for (let attempt = 0; attempt < 60; attempt += 1) {
      await new Promise((done) => setTimeout(done, 1000));
      const tasks = await listFileTasks();
      const task = tasks.items.find((one) => one.id === fileTaskId);
      if (!task) continue;
      if (task.status === 'failed') {
        throw new ApiError(400, 'error.pdf_export.export_not_found', task.errorMessage ?? '', {});
      }
      if (task.status === 'success') {
        await downloadPdf(fileTaskId, task.fileName);
        return;
      }
    }
    throw new ApiError(408, 'error.pdf_export.export_is_not_ready_yet', '', {});
  }

  const saveAsTemplate = () =>
    act(async () => {
      savedTemplate = false;
      await createTemplate({
        title: data.page.title ?? t('Untitled'),
        icon: data.page.icon ?? undefined,
        content: data.page.content,
        spaceId: data.page.spaceId
      });
      savedTemplate = true;
    });

  let removing = $state(false);

  const remove = () =>
    act(async () => {
      await deletePage(data.page.id);
      await invalidateAll();
      await goto(`/s/${data.space?.slug ?? ''}`);
    });

  let copied = $state(false);
  let copyTimer: ReturnType<typeof setTimeout> | null = null;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      copied = true;
      if (copyTimer) clearTimeout(copyTimer);
      copyTimer = setTimeout(() => (copied = false), 2000);
    } catch {}
  }

  $effect(() => () => {
    if (copyTimer) clearTimeout(copyTimer);
  });

  function print() {
    setTimeout(() => window.print(), 250);
  }

  $effect(() => {
    sidePanel.hydrate();
  });

  $effect(() => {
    void data.page.id;
    untrack(() => {
      moving = false;
      exporting = false;
      choosing = false;
      savedTemplate = false;
      removing = false;
      copied = false;
      failure = null;
      stats = null;
    });
  });

  let panelTab = $state<string | null>(null);

  const anchored = $derived(page.url.searchParams.get('comment'));

  $effect(() => {
    if (!anchored) return;
    untrack(() => {
      panelTab = 'comments';
      if (!sidePanel.open) sidePanel.toggle();
    });
  });

  function openPanel(wanted: string) {
    if (sidePanel.open && panelTab === wanted) {
      sidePanel.toggle();
      return;
    }
    panelTab = wanted;
    if (!sidePanel.open) sidePanel.toggle();
  }
</script>

<svelte:head><title>{data.page.title ?? t('Untitled')} · Tessera</title></svelte:head>

<div class:lg:me-aside={sidePanel.open}>
  <article data-route="page" class="mx-auto" class:max-w-3xl={!wide}>
    <div
      data-component="PageBar"
      data-page-header
      class="sticky top-header z-10 -mx-4 mb-6 flex min-h-header flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border bg-surface px-4 py-1 sm:h-header sm:flex-nowrap sm:py-0 print:hidden"
    >
      <Breadcrumbs crumbs={data.crumbs} spaceSlug={data.space?.slug ?? ''} />

      <div class="relative flex flex-wrap items-center gap-0.5 sm:shrink-0 sm:flex-nowrap">
        <IconButton
          icon={copied ? IconCheck : IconLink}
          label={copied ? t('Copied') : t('Copy link')}
          onclick={copyLink}
        />
        <IconButton
          icon={data.favorite ? IconStarFilled : IconStar}
          label={data.favorite ? t('Remove from favorites') : t('Add to favorites')}
          disabled={busy}
          onclick={toggleFavorite}
        />
        <IconButton
          icon={watching ? IconBell : IconBellOff}
          label={watching ? t('Unsubscribe') : t('Subscribe')}
          active={watching}
          disabled={busy}
          onclick={toggleWatch}
        />
        {#if canEdit}
          <IconButton
            icon={editing ? IconEye : IconEdit}
            label={editing ? t('Read') : t('Edit')}
            active={editing}
            onclick={() => (editing = !editing)}
          />
          <IconButton
            icon={IconTemplate}
            label={t('New template')}
            disabled={busy}
            onclick={saveAsTemplate}
          />
          <IconButton icon={IconPrinter} label={t('Print PDF')} onclick={print} />
          <IconButton
            icon={IconFileExport}
            label={t('Export')}
            active={exporting}
            disabled={busy}
            onclick={() => (exporting = !exporting)}
          />
          <IconButton icon={IconCopy} label={t('Duplicate')} disabled={busy} onclick={duplicate} />
          <IconButton
            icon={IconFolderSymlink}
            label={t('Move to space')}
            active={moving}
            disabled={busy}
            onclick={() => (moving = !moving)}
          />
          {#if removing}
            <IconButton
              icon={IconTrashX}
              label={t('Confirm')}
              active
              disabled={busy}
              onclick={() => {
                removing = false;
                void remove();
              }}
            />
            <IconButton icon={IconX} label={t('Cancel')} onclick={() => (removing = false)} />
          {:else}
            <IconButton
              icon={IconTrash}
              label={t('Delete')}
              disabled={busy}
              onclick={() => (removing = true)}
            />
          {/if}
        {/if}

        <IconButton
          icon={IconMessage}
          label={t('Comments')}
          active={sidePanel.open && panelTab === 'comments'}
          onclick={() => openPanel('comments')}
        />
        <IconButton
          icon={IconLayoutSidebarRight}
          sided
          label={t('Details')}
          active={sidePanel.open && panelTab !== 'comments'}
          onclick={() => openPanel('history')}
        />

        {#if exporting}
          <PageExport
            pageId={data.page.id}
            title={data.page.title ?? t('Untitled')}
            onpdf={exportPdf}
            onclose={() => (exporting = false)}
          />
        {/if}

        {#if moving}
          <div
            class="absolute end-0 top-10 z-40 max-h-64 w-56 overflow-y-auto rounded-md border border-border bg-surface-raised py-1 shadow-lg"
            role="menu"
          >
            {#each data.spaces.filter((one) => one.id !== data.page.spaceId) as space (space.id)}
              <button
                class="w-full truncate px-3 py-1.5 text-start text-sm hover:bg-surface-hover"
                type="button"
                role="menuitem"
                disabled={busy}
                onclick={() => moveToSpace(space.id)}
              >
                {space.name}
              </button>
            {:else}
              <p class="px-3 py-1.5 text-sm text-text-muted">{t('No spaces yet')}</p>
            {/each}
          </div>
        {/if}
      </div>
    </div>

    <h1
      class="relative mb-6 flex items-start gap-2"
      dir={textDirection(heading ?? '') ?? undefined}
    >
      {#if canEdit}
        <button
          class="mt-0.5 shrink-0 rounded text-3xl leading-tight hover:bg-surface-hover"
          type="button"
          title={t('Choose icon')}
          aria-label={t('Choose icon')}
          aria-expanded={choosing}
          onclick={() => (choosing = !choosing)}
        >
          {#if data.page.icon}
            <span aria-hidden="true">{data.page.icon}</span>
          {:else}
            <IconMoodSmile size={26} stroke={1.6} />
          {/if}
        </button>
        {#if choosing}
          <EmojiPicker
            current={badge}
            onpick={setIcon}
            onclear={clearIcon}
            onclose={() => (choosing = false)}
          />
        {/if}
      {:else if badge}
        <span class="shrink-0 text-3xl leading-tight" aria-hidden="true">{badge}</span>
      {/if}

      <PageTitle
        title={heading}
        editable={canEdit && editing}
        onsave={rename}
        onleave={() => document.querySelector<HTMLElement>('.tiptap')?.focus()}
      />
    </h1>

    {#if failure}<Notice message={failure} />{/if}
    {#if savedTemplate}<Notice tone="info" message={t('Template created successfully')} />{/if}
    {#if cutExport}
      <Notice
        tone="info"
        message={t(
          'The PDF contains {{included}} of {{total}} pages, the limit for one export. Export the remaining subpages separately.',
          cutExport
        )}
      />
    {/if}

    <Editor
      pageId={data.page.id}
      content={data.page.content}
      editable={canEdit && editing}
      author={{
        id: data.session?.user.id ?? null,
        name: data.session?.user.name ?? data.session?.user.email ?? '',
        color: caretColor(data.session?.user.id ?? ''),
        avatarUrl: data.session?.user.avatarUrl ?? null
      }}
      userId={data.session?.user.id}
      spaceId={data.page.spaceId}
      toolbar={wantsToolbar(data.session?.user.settings?.preferences)}
      generative={data.session?.workspace.aiGenerativeEnabled !== false}
      oncount={(counted) => (stats = counted)}
      onpresence={(people) => (present = people)}
    />

    <PagePresence people={present} />
  </article>

  {#if sidePanel.open}
    <PageSidePanel
      pageId={data.page.id}
      spaceId={data.page.spaceId}
      versions={data.versions}
      labels={data.labels}
      backlinkCount={data.backlinkCount}
      permission={data.permission}
      verification={data.verification}
      share={data.share}
      spaceSlug={data.space?.slug ?? ''}
      {stats}
      createdAt={data.page.createdAt ?? null}
      updatedAt={data.page.updatedAt ?? null}
      comments={data.comments}
      content={data.page.content}
      {canComment}
      userId={data.session?.user.id}
      want={panelTab}
      highlight={anchored}
      onclose={() => sidePanel.toggle()}
    />
  {/if}
</div>
