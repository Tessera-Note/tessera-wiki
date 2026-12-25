<script lang="ts">
  import DocumentView from '$lib/features/editor/DocumentView.svelte';

  type Props = {
    content: unknown;
    onready?: () => void;
  };
  const { content, onready }: Props = $props();
</script>

<div data-component="PageBody">
  <DocumentView {content} {onready} />
</div>
