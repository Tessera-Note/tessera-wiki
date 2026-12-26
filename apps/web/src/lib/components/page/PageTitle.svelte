<script lang="ts">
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

  let value = $state('');
  let field: HTMLTextAreaElement | undefined = $state();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let saved = '';

  $effect(() => {
    const incoming = title ?? '';
    if (incoming === saved) return;
    saved = incoming;
    value = incoming;
  });

  function fit() {
    if (!field) return;
    field.style.height = 'auto';
    field.style.height = `${field.scrollHeight}px`;
  }

  $effect(() => {
    value;
    fit();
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
  <textarea
    data-component="PageTitle"
    class="w-full resize-none overflow-hidden border-0 bg-transparent p-0 text-3xl font-semibold leading-tight text-text outline-none placeholder:text-text-muted"
    rows="1"
    aria-label={t('Page title')}
    placeholder={t('Untitled')}
    dir={value ? 'auto' : undefined}
    bind:this={field}
    bind:value
    oninput={onInput}
    onkeydown={onKeydown}
    onblur={flush}
  ></textarea>
{:else}
  <span class="block text-3xl font-semibold leading-tight" dir="auto">{title ?? t('Untitled')}</span
  >
{/if}
