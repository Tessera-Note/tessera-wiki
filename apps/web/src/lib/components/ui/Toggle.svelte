<script lang="ts">
  type Props = {
    checked: boolean;
    label: string;
    hint?: string;
    disabled?: boolean;
    onchange: (checked: boolean) => void;
  };
  const { checked, label, hint, disabled = false, onchange }: Props = $props();
</script>

<label data-component="Toggle" class="mb-4 flex items-start gap-3">
  <input
    class="mt-1"
    type="checkbox"
    {checked}
    {disabled}
    onchange={(event) => {
      const input = event.currentTarget as HTMLInputElement;
      const next = input.checked;
      input.checked = checked;
      onchange(next);
    }}
  />
  <span>
    <span class="block text-sm">{label}</span>
    {#if hint}
      <span class="block text-xs text-text-muted">{hint}</span>
    {/if}
  </span>
</label>
