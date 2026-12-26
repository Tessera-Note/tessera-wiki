<script lang="ts">
  import {
    IconCopy,
    IconFolderSymlink,
    IconLink,
    IconPlus,
    IconStar,
    IconStarFilled,
    IconTrash
  } from '@tabler/icons-svelte';
  import { locale } from '$lib/stores/i18n.svelte';
  import type { Space } from '$lib/features/space/services/spaces';

  type Props = {
    canEdit: boolean;
    spaces: Space[];
    spaceId: string;
    busy: boolean;
    favorite: boolean;
    onsubpage: () => void;
    onduplicate: () => void;
    oncopy: (spaceId: string) => void;
    onmove: (spaceId: string) => void;
    onfavorite: () => void;
    oncopylink: () => void;
    ondelete: () => void;
    onclose: () => void;
  };
  const {
    canEdit,
    spaces,
    spaceId,
    busy,
    favorite,
    onsubpage,
    onduplicate,
    oncopy,
    onmove,
    onfavorite,
    oncopylink,
    ondelete,
    onclose
  }: Props = $props();

  const t = $derived(locale.t);

  let moving = $state(false);
  let copying = $state(false);
  let asking = $state(false);

  const targets = $derived(spaces.filter((space) => space.id !== spaceId));
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && onclose()} onpointerdown={onclose} />

<div
  data-component="PageMenu"
  class="absolute end-0 z-40 mt-1 w-56 rounded-md border border-border bg-surface-raised py-1 shadow-lg"
  role="menu"
  tabindex="-1"
  onpointerdown={(event) => event.stopPropagation()}
>
  <button
    class="flex w-full items-center gap-2 px-3 py-1.5 text-start text-sm hover:bg-surface-hover"
    type="button"
    role="menuitem"
    disabled={busy}
    onclick={onfavorite}
  >
    {#if favorite}
      <IconStarFilled size={16} />
    {:else}
      <IconStar size={16} stroke={1.7} />
    {/if}
    {favorite ? t('Remove from favorites') : t('Add to favorites')}
  </button>
  <button
    class="flex w-full items-center gap-2 px-3 py-1.5 text-start text-sm hover:bg-surface-hover"
    type="button"
    role="menuitem"
    disabled={busy}
    onclick={oncopylink}
  >
    <IconLink size={16} stroke={1.7} />
    {t('Copy link')}
  </button>

  {#if canEdit}
    <button
      class="flex w-full items-center gap-2 px-3 py-1.5 text-start text-sm hover:bg-surface-hover"
      type="button"
      role="menuitem"
      disabled={busy}
      onclick={onsubpage}
    >
      <IconPlus size={16} stroke={1.7} />
      {t('New subpage')}
    </button>
    <button
      class="flex w-full items-center gap-2 px-3 py-1.5 text-start text-sm hover:bg-surface-hover"
      type="button"
      role="menuitem"
      disabled={busy}
      onclick={onduplicate}
    >
      <IconCopy size={16} stroke={1.7} />
      {t('Duplicate')}
    </button>

    {#if targets.length > 0}
      <button
        class="flex w-full items-center gap-2 px-3 py-1.5 text-start text-sm hover:bg-surface-hover"
        type="button"
        role="menuitem"
        aria-expanded={copying}
        disabled={busy}
        onclick={() => {
          copying = !copying;
          moving = false;
        }}
      >
        <IconCopy size={16} stroke={1.7} />
        {t('Copy to space')}
      </button>
      {#if copying}
        <div class="max-h-48 overflow-y-auto border-y border-border py-1">
          {#each targets as space (space.id)}
            <button
              class="w-full truncate px-8 py-1 text-start text-sm hover:bg-surface-hover"
              type="button"
              role="menuitem"
              disabled={busy}
              onclick={() => oncopy(space.id)}
            >
              {space.name}
            </button>
          {/each}
        </div>
      {/if}

      <button
        class="flex w-full items-center gap-2 px-3 py-1.5 text-start text-sm hover:bg-surface-hover"
        type="button"
        role="menuitem"
        aria-expanded={moving}
        disabled={busy}
        onclick={() => {
          moving = !moving;
          copying = false;
        }}
      >
        <IconFolderSymlink size={16} stroke={1.7} />
        {t('Move to space')}
      </button>
      {#if moving}
        <div class="max-h-48 overflow-y-auto border-y border-border py-1">
          {#each targets as space (space.id)}
            <button
              class="w-full truncate px-8 py-1 text-start text-sm hover:bg-surface-hover"
              type="button"
              role="menuitem"
              disabled={busy}
              onclick={() => onmove(space.id)}
            >
              {space.name}
            </button>
          {/each}
        </div>
      {/if}
    {/if}

    {#if asking}
      <div class="px-3 py-1.5">
        <p class="mb-2 text-sm text-danger">{t('Send this page to the trash?')}</p>
        <div class="flex gap-2">
          <button
            class="rounded px-2 py-1 text-sm text-danger hover:bg-surface-hover"
            type="button"
            disabled={busy}
            onclick={() => {
              asking = false;
              ondelete();
            }}
          >
            {t('Move to trash')}
          </button>
          <button
            class="rounded px-2 py-1 text-sm text-text-muted hover:bg-surface-hover hover:text-text"
            type="button"
            onclick={() => (asking = false)}
          >
            {t('Cancel')}
          </button>
        </div>
      </div>
    {:else}
      <button
        class="flex w-full items-center gap-2 px-3 py-1.5 text-start text-sm text-danger hover:bg-surface-hover"
        type="button"
        role="menuitem"
        disabled={busy}
        onclick={() => (asking = true)}
      >
        <IconTrash size={16} stroke={1.7} />
        {t('Delete')}
      </button>
    {/if}
  {:else}
    <p class="px-3 py-1.5 text-sm text-text-muted">
      {t('You do not have permission to perform this action')}
    </p>
  {/if}
</div>
