<script lang="ts">
  import type { Snippet } from 'svelte';

  type Props = { children: Snippet };
  const { children }: Props = $props();
</script>

<div data-section="settings" class="min-w-0">{@render children()}</div>
