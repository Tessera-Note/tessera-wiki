<script lang="ts">
  import type { Snippet } from 'svelte';

  type Props = {
    type?: 'button' | 'submit';
    variant?: 'primary' | 'quiet';
    wide?: boolean;
    disabled?: boolean;
    onclick?: () => void;
    children: Snippet;
  };
  const {
    type = 'button',
    variant = 'primary',
    wide = false,
    disabled = false,
    onclick,
    children
  }: Props = $props();
</script>

<button
  data-component="Button"
  class="{wide
    ? 'flex w-full'
    : 'inline-flex'} h-9 items-center justify-center rounded px-[18px] text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 {variant ===
  'primary'
    ? 'bg-accent text-accent-text hover:bg-accent-hover'
    : 'border border-border bg-surface-raised text-text hover:bg-surface-hover'}"
  {type}
  {disabled}
  {onclick}
>
  {@render children()}
</button>
