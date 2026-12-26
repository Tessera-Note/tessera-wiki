<script lang="ts">
  import { untrack } from 'svelte';
  import { locale } from '$lib/stores/i18n.svelte';

  type Props = {
    title: string | null;
    editable: boolean;
    onsave: (title: string) => void;
    onleave?: () => void;
  };
  const { title, editable, onsave, onleave }: Props = $props();

  const t = $derived(locale.t);

  const DELAY = 500;

  let value = $state(untrack(() => title ?? ''));
  let timer: ReturnType<typeof setTimeout> | null = null;
  let saved = untrack(() => title ?? '');

  $effect(() => {
    const incoming = title ?? '';
    if (incoming === saved) return;
    saved = incoming;
    value = incoming;
  });

  function flush() {
    if (timer) clearTimeout(timer);
    timer = null;
    const wanted = value.trim();
    if (wanted === saved.trim()) return;
    saved = wanted;
    onsave(wanted);
  }

  function onInput() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(flush, DELAY);
  }

  function onKeydown(event: KeyboardEvent) {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    flush();
    onleave?.();
  }

  $effect(() => () => flush());
</script>

{#if editable}
  <span class="grid min-w-0 flex-1 grid-cols-1 text-3xl font-semibold leading-tight">
    <span
      class="invisible col-start-1 row-start-1 whitespace-pre-wrap break-words"
      aria-hidden="true">{value || t('Untitled')}{' '}</span
    >
    <textarea
      data-component="PageTitle"
      class="col-start-1 row-start-1 h-full w-full resize-none overflow-hidden border-0 bg-transparent p-0 text-text outline-none placeholder:text-text-muted"
      rows="1"
      aria-label={t('Page title')}
      placeholder={t('Untitled')}
      dir={value ? 'auto' : undefined}
      bind:value
      oninput={onInput}
      onkeydown={onKeydown}
      onblur={flush}
    ></textarea>
  </span>
{:else}
  <span class="block text-3xl font-semibold leading-tight" dir="auto">{title ?? t('Untitled')}</span
  >
{/if}
