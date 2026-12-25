<script lang="ts">
  import type { Snippet } from 'svelte';

  type Props = { children: Snippet };
  const { children }: Props = $props();
</script>

<div data-section="auth" class="min-h-screen bg-surface-muted px-4 pb-12">
  <div class="mx-auto w-full max-w-[420px]">
    <div class="flex items-center justify-center gap-2 pt-[80px] sm:pt-[80px]">
      <img src="/favicon.svg" alt="Tessera" width="22" height="22" />
      <span class="select-none text-[28px] font-bold leading-none">Tessera</span>
    </div>

    <main class="mt-10">
      {@render children()}
    </main>
  </div>
</div>
