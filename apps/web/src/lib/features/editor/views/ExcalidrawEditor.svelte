<script lang="ts" module>
  export const canvasLanguage = (code: string) =>
    ({ 'en-US': 'en', 'ar-AE': 'ar-SA' })[code] ?? code;
</script>

<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { errorText } from '$lib/api/failure';
  import Button from '$lib/components/ui/Button.svelte';
  import Notice from '$lib/components/ui/Notice.svelte';
  import { localeDirection } from '$lib/i18n';
  import { locale } from '$lib/stores/i18n.svelte';

  type Props = {
    svg: string;
    save: (svg: string) => Promise<void>;
    close: () => void;
  };
  const { svg, save, close }: Props = $props();

  const t = $derived(locale.t);

  let host: HTMLDivElement;
  let busy = $state(false);
  let failure = $state<string | null>(null);
  let failed = $state(false);

  let root: { unmount: () => void } | null = null;
  let api: any = null;

  onMount(() => {
    let cancelled = false;

    void (async () => {
      try {
        (window as unknown as { EXCALIDRAW_ASSET_PATH?: string }).EXCALIDRAW_ASSET_PATH =
          '/excalidraw-assets/';

        const [React, { createRoot }, excalidraw] = await Promise.all([
          import('react'),
          import('react-dom/client'),
          import('@excalidraw/excalidraw'),
          import('@excalidraw/excalidraw/index.css')
        ]);
        if (cancelled) return;

        let initial: { elements: unknown[]; files: Record<string, unknown> } = {
          elements: [],
          files: {}
        };
        if (svg) {
          try {
            const loaded = (await excalidraw.loadSceneOrLibraryFromBlob(
              new Blob([svg], { type: 'image/svg+xml' }),
              null,
              null
            )) as { data?: { elements?: unknown[]; files?: Record<string, unknown> } };
            initial = {
              elements: loaded?.data?.elements ?? [],
              files: loaded?.data?.files ?? {}
            };
          } catch {
            initial = { elements: [], files: {} };
          }
        }

        const created = createRoot(host);
        root = created;
        const options: Record<string, unknown> = {
          initialData: {
            elements: initial.elements,
            files: initial.files,
            appState: { viewBackgroundColor: '#ffffff' }
          },
          excalidrawAPI: (instance: unknown) => {
            api = instance;
          },
          langCode: canvasLanguage(locale.current)
        };
        created.render(React.createElement(excalidraw.Excalidraw as never, options as never));
      } catch (error) {
        failed = true;
        console.error('The canvas did not open', error);
      }
    })();

    return () => {
      cancelled = true;
      document.documentElement.lang = locale.current;
      document.documentElement.dir = localeDirection(locale.current);
    };
  });

  onDestroy(() => root?.unmount());

  async function apply() {
    if (!api) return;
    busy = true;
    try {
      const excalidraw = await import('@excalidraw/excalidraw');
      const image = await (
        excalidraw.exportToSvg as unknown as (options: object) => Promise<SVGElement>
      )({
        elements: api.getSceneElements(),
        appState: { exportEmbedScene: true, exportWithDarkMode: false },
        files: api.getFiles()
      });

      const text = new XMLSerializer()
        .serializeToString(image)
        .replace(
          /https:\/\/unpkg\.com\/@excalidraw\/excalidraw@[^/]*\/dist\/prod\//g,
          '/excalidraw-assets/'
        );

      await save(text);
      close();
    } catch (error) {
      failure = errorText(error, t);
    } finally {
      busy = false;
    }
  }
</script>

<div
  data-component="ExcalidrawEditor"
  class="fixed inset-0 z-50 flex flex-col bg-surface"
  role="dialog"
  aria-label={t('Excalidraw (Whiteboard)')}
>
  <div
    class="flex items-center justify-between border-b border-border px-4 py-2"
    dir={localeDirection(locale.current)}
  >
    <p class="text-sm font-medium">{t('Excalidraw (Whiteboard)')}</p>
    <div class="flex gap-2">
      <Button disabled={busy || failed} onclick={apply}>{t('Save')}</Button>
      <Button variant="quiet" disabled={busy} onclick={close}>{t('Close')}</Button>
    </div>
  </div>

  {#if failed}
    <p class="p-4 text-sm text-danger" role="alert">{t('Something went wrong')}</p>
  {/if}
  {#if failure}
    <div class="px-4 py-2"><Notice message={failure} /></div>
  {/if}
  <div bind:this={host} class="flex-1"></div>
</div>
