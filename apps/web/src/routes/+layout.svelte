<script lang="ts">
  import '../app.css';
  import { onMount } from 'svelte';
  import { locale } from '$lib/stores/i18n.svelte';
  import { theme } from '$lib/stores/theme.svelte';
  import { markAppHydrated } from '$lib/stores/hydration';
  import type { Snippet } from 'svelte';
  import type { LayoutData } from './$types';

  type Props = { data: LayoutData; children: Snippet };
  const { data, children }: Props = $props();

  $effect(() => {
    locale.apply(data.locale, data.dictionary);
  });

  onMount(() => {
    theme.hydrate();
    markAppHydrated();
  });
</script>

{@render children()}
