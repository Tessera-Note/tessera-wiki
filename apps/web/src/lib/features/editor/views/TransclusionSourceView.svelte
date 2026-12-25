<script lang="ts">
  import { page as current } from '$app/state';
  import { copyText } from '$lib/features/clipboard';
  import { locale } from '$lib/stores/i18n.svelte';
  import type { NodeViewProps } from '../node-view.svelte';

  type Props = NodeViewProps;
  const { attributes, editable }: Props = $props();

  const t = $derived(locale.t);

  const blockId = $derived(String(attributes.id ?? ''));
  let copied = $state(false);

  async function copyReference() {
    const host = current.data?.page as { id: string } | undefined;
    if (!host || !blockId) return;
    copied = await copyText(`${host.id}#${blockId}`);
    setTimeout(() => (copied = false), 2000);
  }
</script>

<div
  data-component="TransclusionSourceView"
  class="my-3 rounded border-l-4 border-accent bg-surface-muted py-2 pl-3 pr-2"
>
  <div class="mb-1 flex items-center justify-between text-xs text-text-muted">
    <span>{t('Synced block')}</span>
    {#if editable}
      <button class="hover:underline" type="button" onclick={copyReference}>
        {copied ? t('Copied') : t('Copy synced block')}
      </button>
    {/if}
  </div>
  <div data-node-view-content></div>
</div>
