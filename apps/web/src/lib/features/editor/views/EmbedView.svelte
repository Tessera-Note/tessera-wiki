<script lang="ts">
  import { locale } from '$lib/stores/i18n.svelte';
  import { printSheet } from '$lib/stores/print.svelte';
  import { getEmbedUrlAndProvider, sanitizeUrl } from '@tessera/editor-ext';

  type Props = {
    node: { attrs: Record<string, unknown> };
    editor: { isEditable: boolean };
    updateAttributes: (attrs: Record<string, unknown>) => void;
  };
  const { node, editor, updateAttributes }: Props = $props();

  const t = $derived(locale.t);

  const src = $derived(String(node.attrs.src ?? ''));
  const provider = $derived(String(node.attrs.provider ?? ''));
  const width = $derived(Number(node.attrs.width) || 800);
  const height = $derived(Number(node.attrs.height) || 450);

  const player = $derived(src ? sanitizeUrl(src) : '');

  let draft = $state('');

  function apply() {
    const wanted = draft.trim();
    if (!wanted) return;
    const found = getEmbedUrlAndProvider(wanted);
    updateAttributes({ src: found.embedUrl, provider: found.provider });
    draft = '';
  }
</script>

<div data-component="EmbedView" class="my-3" data-provider={provider}>
  {#if player && printSheet.active}
    <p data-component="EmbedPrint" class="text-sm">{t('Embedded video')}</p>
    <p class="text-sm"><a class="underline" href={player}>{player}</a></p>
  {:else if player}
    <iframe
      class="w-full rounded-lg border border-border bg-surface-muted"
      style="max-width: {width}px; aspect-ratio: {width} / {height};"
      src={player}
      title={t('Embedded video')}
      loading="lazy"
      referrerpolicy="strict-origin-when-cross-origin"
      sandbox="allow-scripts allow-same-origin allow-popups allow-presentation"
      allow="encrypted-media; picture-in-picture; fullscreen"
      allowfullscreen
    ></iframe>
  {:else if editor.isEditable}
    <div class="rounded-lg border border-dashed border-border p-3">
      <label class="block text-sm text-text-muted" for="embed-url">{t('Embed link')}</label>
      <div class="mt-2 flex gap-2">
        <input
          id="embed-url"
          class="w-full rounded border border-border-input bg-surface px-2 py-1"
          placeholder="https://www.youtube.com/watch?v=..."
          bind:value={draft}
          onkeydown={(event) => event.key === 'Enter' && apply()}
        />
        <button
          type="button"
          class="rounded bg-accent px-3 py-1 text-accent-text hover:bg-accent-hover"
          onclick={apply}
        >
          {t('Add')}
        </button>
      </div>
    </div>
  {:else}
    <p class="text-sm text-text-muted">{t('Embed link')}</p>
  {/if}
</div>
