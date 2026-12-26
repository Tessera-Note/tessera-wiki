<script lang="ts">
  import { appHydrated } from '$lib/stores/hydration';
  import { printSheet } from '$lib/stores/print.svelte';
  import { locale } from '$lib/stores/i18n.svelte';
  import { plainText } from '$lib/features/page/document';

  type Props = {
    content: unknown;
    onready?: () => void;
  };
  const { content, onready }: Props = $props();

  const t = $derived(locale.t);
  const text = $derived(plainText(content));

  const atInitialLoad = !appHydrated();
  const onPrintSheet = printSheet.active;
  const built = { before: false };

  let host: HTMLDivElement;
  let mounted = $state(false);
  let waited = $state(atInitialLoad || onPrintSheet);
  const FALLBACK_WAIT = 600;

  $effect(() => {
    const shown = content;
    let editor: { destroy: () => void; isDestroyed: boolean } | null = null;
    let cancelled = false;
    const loadByLink = built.before ? !appHydrated() : atInitialLoad;
    const immediate = loadByLink || onPrintSheet;
    built.before = true;
    waited = immediate;
    const timer = immediate ? undefined : setTimeout(() => (waited = true), FALLBACK_WAIT);

    void (async () => {
      try {
        const [{ Editor }, { editorExtensions }] = await Promise.all([
          import('@tiptap/core'),
          import('./extensions')
        ]);
        if (cancelled) return;

        const made = new Editor({
          element: host,
          editable: false,
          extensions: editorExtensions(),
          content: (shown ?? null) as never,
          editorProps: {
            attributes: { class: 'tessera-doc', 'data-component': 'DocumentView' }
          }
        });
        editor = made as unknown as { destroy: () => void; isDestroyed: boolean };
        mounted = true;
        onready?.();
      } catch (error) {
        if (!cancelled) waited = true;
        console.error('The document view did not build', error);
        onready?.();
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(timer);
      editor?.destroy();
      editor = null;
      mounted = false;
      waited = immediate;
    };
  });
</script>

<div data-component="DocumentBody">
  <div bind:this={host}></div>
  {#if !mounted && waited}
    <div class="tessera-doc whitespace-pre-wrap" dir={text ? 'auto' : undefined}>
      {#if text}
        {text}
      {:else}
        <p class="text-text-muted">{t('This page has no content yet')}</p>
      {/if}
    </div>
  {/if}
</div>
