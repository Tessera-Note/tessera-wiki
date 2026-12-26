<script lang="ts">
  import { untrack } from 'svelte';
  import type { Editor } from '@tiptap/core';
  import Button from '$lib/components/ui/Button.svelte';
  import { errorText } from '$lib/api/failure';
  import CommentEditor from '../CommentEditor.svelte';
  import { createComment } from '$lib/features/page/services/comments';
  import { locale } from '$lib/stores/i18n.svelte';
  import { place } from './place';

  type Props = {
    editor: Editor;
    pageId: string;
    spaceId?: string | null;
    userId?: string | null;
    at: { left: number; rtl?: boolean; bottom: number };
    onclose: () => void;
  };
  const { editor, pageId, spaceId = null, userId = null, at, onclose }: Props = $props();

  const t = $derived(locale.t);

  const anchor = untrack(() => ({
    range: { from: editor.state.selection.from, to: editor.state.selection.to },
    quote: editor.state.doc.textBetween(editor.state.selection.from, editor.state.selection.to, ' ')
  }));
  const range = anchor.range;
  const quote = anchor.quote;

  let field = $state<CommentEditor | null>(null);
  let busy = $state(false);
  let failure = $state<string | null>(null);

  $effect(() => {
    untrack(() => editor.chain().setCommentDecoration().run());
  });

  function cancel() {
    editor.chain().focus().unsetCommentDecoration().run();
    onclose();
  }

  async function submit(event?: SubmitEvent) {
    event?.preventDefault();
    const content = field?.content();
    if (!content || field?.isEmpty()) return;

    busy = true;
    failure = null;
    try {
      const created = await createComment({ pageId, content, selection: quote });
      editor
        .chain()
        .focus()
        .unsetCommentDecoration()
        .setTextSelection(range)
        .setComment(created.id)
        .run();
      onclose();
    } catch (error) {
      failure = errorText(error, t);
    } finally {
      busy = false;
    }
  }
</script>

<form
  data-component="CommentBox"
  class="fixed z-50 w-72 rounded-md border border-border bg-surface-raised p-2 shadow-lg"
  use:place={at}
  style:top="{at.bottom + 8}px"
  onsubmit={submit}
>
  {#if quote}
    <p class="mb-2 line-clamp-3 border-s-2 border-accent ps-2 text-xs text-text-muted">{quote}</p>
  {/if}
  <div class="mb-2">
    <CommentEditor
      bind:this={field}
      focused
      {spaceId}
      {userId}
      fail={(error) => (failure = errorText(error, t))}
      onsubmit={() => void submit()}
    />
  </div>
  <div class="flex gap-2">
    <Button type="submit" disabled={busy}>{busy ? t('Loading...') : t('Add comment')}</Button>
    <Button variant="quiet" onclick={cancel}>{t('Cancel')}</Button>
  </div>
  {#if failure}<p class="mt-2 text-sm text-danger" role="alert">{failure}</p>{/if}
</form>
