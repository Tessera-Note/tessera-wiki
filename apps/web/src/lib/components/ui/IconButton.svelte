<script lang="ts">
  import type { ComponentType } from 'svelte';

  type Props = {
    icon: ComponentType;
    label: string;
    active?: boolean;
    disabled?: boolean;
    sided?: boolean;
    onclick?: () => void;
  };
  const {
    icon: Icon,
    label,
    active = false,
    disabled = false,
    sided = false,
    onclick
  }: Props = $props();
</script>

<button
  data-component="IconButton"
  class="flex h-8 w-8 items-center justify-center rounded text-text-muted transition-colors hover:bg-surface-hover hover:text-text disabled:cursor-not-allowed disabled:opacity-50"
  class:bg-surface-active={active}
  class:text-text={active}
  type="button"
  title={label}
  aria-label={label}
  aria-pressed={active}
  {disabled}
  {onclick}
>
  <Icon class={sided ? 'rtl:-scale-x-100' : undefined} size={18} stroke={1.7} />
</button>
