<script lang="ts">
  import type { SvelteNodeProps } from '../dist/editor.js'
  let { state: snapshot, content, updateAttributes }: SvelteNodeProps = $props()
  const kinds = {
    default: 'Default',
    info: 'Info',
    note: 'Note',
    success: 'Success',
    warning: 'Warning',
    danger: 'Danger',
  }
</script>

<aside data-callout-type={$snapshot.node.attrs.type}>
  {#if $snapshot.editable}
    <select
      contenteditable="false"
      aria-label="Callout type"
      value={$snapshot.node.attrs.type}
      onchange={(event) => updateAttributes({ type: event.currentTarget.value })}
    >
      {#each Object.entries(kinds) as [key, label]}
        <option value={key}>{label}</option>
      {/each}
    </select>
  {/if}
  <div {@attach content}></div>
</aside>
