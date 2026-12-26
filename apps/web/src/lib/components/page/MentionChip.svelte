<script lang="ts">
  import { IconFileDescription } from '@tabler/icons-svelte';
  import { ApiError } from '$lib/api/client';
  import { pageOnce } from '$lib/features/page/services/page-cache';
  import { mentionTarget } from '$lib/features/user/services/mentions';
  import { locale } from '$lib/stores/i18n.svelte';

  type Props = {
    page: boolean;
    label: string;
    entityId?: string | null;
    slugId?: string | null;
    anchorId?: string | null;
  };
  const { page, label, entityId = null, slugId = null, anchorId = null }: Props = $props();

  const t = $derived(locale.t);

  type State =
    | { kind: 'unknown' }
    | { kind: 'gone' }
    | { kind: 'closed' }
    | { kind: 'found'; title: string | null; icon: string | null; deactivated: boolean };

  let state = $state<State>({ kind: 'unknown' });

  $effect(() => {
    const isPage = page;
    const who = entityId;
    const key = slugId;

    let dropped = false;

    if (isPage) {
      if (key) {
        void pageOnce(key)
          .then((found) => {
            if (dropped) return;
            state = { kind: 'found', title: found.title, icon: found.icon, deactivated: false };
          })
          .catch((error: unknown) => {
            if (dropped) return;
            const status = error instanceof ApiError ? error.status : 0;
            if (status === 404) state = { kind: 'gone' };
            else if (status === 403) state = { kind: 'closed' };
          });
      }
    } else if (who) {
      void mentionTarget(who)
        .then((found) => {
          if (dropped) return;
          state = found
            ? { kind: 'found', title: found.name, icon: null, deactivated: found.deactivated }
            : { kind: 'gone' };
        })
        .catch(() => {});
    }

    return () => {
      dropped = true;
    };
  });

  const shown = $derived(state.kind === 'found' && state.title ? state.title : label);

  const userGone = $derived(!page && state.kind === 'gone');
  const userDim = $derived(userGone || (state.kind === 'found' && state.deactivated));
  const userTitle = $derived(
    userGone
      ? t('This account no longer exists.')
      : state.kind === 'found' && state.deactivated
        ? t('This account is deactivated.')
        : undefined
  );

  const pageGone = $derived(page && state.kind === 'gone');
  const pageClosed = $derived(page && state.kind === 'closed');
  const icon = $derived(state.kind === 'found' ? state.icon : null);
  const href = $derived(`/p/${slugId}${anchorId ? `#${anchorId}` : ''}`);
</script>

{#if page && slugId && !pageGone}
  <a
    data-component="MentionChip"
    class="rounded bg-accent-soft px-1 py-0.5 text-sm no-underline {pageClosed
      ? 'text-muted'
      : 'text-accent'}"
    {href}
    title={pageClosed ? t("You don't have access to this page.") : undefined}
  >
    {#if icon}<span class="me-0.5">{icon}</span>{:else}<IconFileDescription
        size={14}
        class="mb-0.5 inline"
      />{/if}{shown}
  </a>
{:else if page && pageGone}
  <span
    data-component="MentionChip"
    class="rounded bg-surface-muted px-1 py-0.5 text-sm text-muted line-through"
    title={t('This page no longer exists. It may have been deleted.')}
  >
    <IconFileDescription size={14} class="mb-0.5 inline" />{shown}
  </span>
{:else}
  <span
    data-component="MentionChip"
    class="rounded bg-accent-soft px-1 py-0.5 text-sm {userDim ? 'text-muted' : 'text-accent'}"
    dir="auto"
    title={userTitle}
  >
    @{userGone ? t('Deleted user') : shown}
  </span>
{/if}
