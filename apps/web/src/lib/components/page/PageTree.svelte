<script lang="ts">
  import { page as current } from '$app/state';
  import { breadcrumbs, pageTree, type PageSummary } from '$lib/features/page/services/pages';
  import { favoritePageIds } from '$lib/features/page/services/favorites';
  import { listSpaces, type Space } from '$lib/features/space/services/spaces';
  import { onRealtime } from '$lib/features/realtime/socket';
  import { locale } from '$lib/stores/i18n.svelte';
  import PageTreeNode from './PageTreeNode.svelte';

  type Props = { spaceId: string; spaceSlug: string };
  const { spaceId, spaceSlug }: Props = $props();

  let roots = $state<PageSummary[]>([]);
  let loading = $state(true);
  let spaces = $state<Space[]>([]);

  $effect(() => {
    listSpaces()
      .then((found) => (spaces = found))
      .catch(() => {
        spaces = [];
      });
  });

  let favorites = $state<Set<string>>(new Set());
  let favoriteTick = $state(0);

  $effect(() => {
    void favoriteTick;
    favoritePageIds()
      .then((found) => (favorites = new Set(found)))
      .catch(() => {
        favorites = new Set();
      });
  });
  let ancestors = $state<Set<string>>(new Set());

  $effect(() => {
    const slug = current.params.pageSlug;
    if (!slug) {
      ancestors = new Set();
      return;
    }
    let dropped = false;
    void breadcrumbs(slug)
      .then((chain) => {
        if (!dropped) ancestors = new Set(chain.map((one) => one.id));
      })
      .catch(() => {});
    return () => {
      dropped = true;
    };
  });

  let refresh = $state(0);

  const t = $derived(locale.t);

  let loadedSpace: string | null = null;
  let loadedRefresh = -1;

  $effect(() => {
    const wanted = spaceId;
    const tick = refresh;

    if (wanted === loadedSpace && tick === loadedRefresh) return;

    const other = wanted !== loadedSpace;
    loadedSpace = wanted;
    loadedRefresh = tick;

    if (other) {
      roots = [];
      loading = true;
    }

    pageTree(wanted, null)
      .then((found) => {
        if (wanted === loadedSpace) roots = found;
      })
      .catch(() => {
        if (wanted === loadedSpace) roots = [];
      })
      .finally(() => {
        if (wanted === loadedSpace) loading = false;
      });
  });

  $effect(() => {
    return onRealtime((event) => {
      if (event.operation !== 'refetchRootTreeNodeEvent') return;
      if (event.spaceId && event.spaceId !== spaceId) return;
      refresh += 1;
    });
  });
</script>

<div data-component="PageTree" class="space-y-0.5">
  {#if loading}
    <p class="px-2 py-1 text-sm text-text-muted">{t('Loading...')}</p>
  {:else}
    {#each roots as node (node.id)}
      <PageTreeNode
        {node}
        {spaceSlug}
        depth={0}
        activeSlug={current.params.pageSlug}
        {ancestors}
        siblings={roots}
        {spaces}
        {favorites}
        onchanged={() => (refresh += 1)}
        onfavorites={() => (favoriteTick += 1)}
      />
    {:else}
      <p class="px-2 py-1 text-sm text-text-muted">{t('No pages in this space')}</p>
    {/each}
  {/if}
</div>
