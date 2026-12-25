<script lang="ts">
  import { invalidateAll } from '$app/navigation';
  import Avatar from '$lib/components/ui/Avatar.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Notice from '$lib/components/ui/Notice.svelte';
  import RichText from '$lib/components/page/RichText.svelte';
  import CommentEditor from '$lib/features/editor/CommentEditor.svelte';
  import { errorText } from '$lib/api/failure';
  import { copyText } from '$lib/features/clipboard';
  import {
    createComment,
    deleteComment,
    resolveComment,
    updateComment,
    type Comment
  } from '$lib/features/page/services/comments';
  import { onRealtime } from '$lib/features/realtime/socket';
  import { locale } from '$lib/stores/i18n.svelte';

  type Props = {
    bare?: boolean;
    pageId: string;
    comments: Comment[];
    userId?: string | null;
    spaceId?: string | null;
    highlight?: string | null;
    canComment?: boolean;
  };
  const {
    pageId,
    comments,
    userId,
    spaceId = null,
    canComment = true,
    bare = false,
    highlight = null
  }: Props = $props();

  const t = $derived(locale.t);

  let busy = $state(false);
  let failure = $state<string | null>(null);
  let copied = $state<string | null>(null);

  async function copyLink(commentId: string) {
    const origin = typeof window === 'undefined' ? '' : window.location.origin;
    copied = (await copyText(`${origin}/c/${commentId}`)) ? commentId : null;
    if (copied) setTimeout(() => (copied = null), 2000);
  }

  let host = $state<HTMLElement | null>(null);
  $effect(() => {
    const wanted = highlight;
    if (!wanted || !host) return;
    host.querySelector(`[data-comment="${wanted}"]`)?.scrollIntoView({ block: 'center' });
  });
  let editing = $state<string | null>(null);
  let asking = $state<string | null>(null);

  let composer = $state<CommentEditor | null>(null);
  let draft = $state<CommentEditor | null>(null);

  async function act(action: () => Promise<unknown>) {
    busy = true;
    failure = null;
    try {
      await action();
      await invalidateAll();
    } catch (error) {
      failure = errorText(error, t);
    } finally {
      busy = false;
    }
  }

  function save(id: string) {
    const content = draft?.content();
    if (!content || draft?.isEmpty()) return;
    return act(async () => {
      await updateComment(id, content);
      editing = null;
    });
  }

  $effect(() => {
    return onRealtime((event) => {
      const kinds = ['commentCreated', 'commentUpdated', 'commentDeleted', 'commentResolved'];
      if (!kinds.includes(String(event.operation ?? ''))) return;
      if (event.pageId && event.pageId !== pageId) return;
      void invalidateAll();
    });
  });

  async function submit() {
    const content = composer?.content();
    if (!content || composer?.isEmpty()) return;

    busy = true;
    failure = null;
    try {
      await createComment({ pageId, content });
      composer?.clear();
      await invalidateAll();
    } catch (error) {
      failure = errorText(error, t);
    } finally {
      busy = false;
    }
  }
</script>

<section
  bind:this={host}
  data-component="PageComments"
  class={bare ? '' : 'mt-12 border-t border-border pt-6'}
>
  {#if !bare}
    <h2 class="mb-4 text-lg font-medium">{t('Comments')}</h2>
  {/if}

  <ul class="mb-6 space-y-3">
    {#each comments as comment (comment.id)}
      <li
        class="card-soft rounded-md border bg-surface-raised p-3"
        class:border-border={highlight !== comment.id}
        class:border-accent={highlight === comment.id}
        data-comment={comment.id}
      >
        <div class="mb-2 flex items-center gap-2">
          <Avatar src={comment.creatorAvatarUrl} name={comment.creatorName} size={24} />
          <span class="text-sm font-medium">
            {comment.creatorName ?? t('Unknown user')}
          </span>
          <span class="text-xs text-text-muted">
            {new Date(comment.createdAt).toLocaleString(locale.current)}
          </span>
          {#if comment.resolvedAt}
            <span class="text-xs text-text-muted">{t('Resolved')}</span>
          {/if}
        </div>

        {#if comment.selection}
          <p class="mb-2 line-clamp-3 border-l-2 border-accent pl-2 text-xs text-text-muted">
            {comment.selection}
          </p>
        {/if}

        {#if editing === comment.id}
          <div class="flex flex-col gap-2">
            <CommentEditor
              bind:this={draft}
              initial={comment.content}
              {spaceId}
              {userId}
              fail={(error) => (failure = errorText(error, t))}
              onsubmit={() => save(comment.id)}
            />
            <span class="flex gap-2">
              <Button disabled={busy} onclick={() => save(comment.id)}>{t('Save')}</Button>
              <Button variant="quiet" onclick={() => (editing = null)}>{t('Cancel')}</Button>
            </span>
          </div>
        {:else}
          <div class:text-text-muted={comment.resolvedAt}>
            <RichText content={comment.content} />
          </div>
        {/if}

        <p class="mt-1 flex flex-wrap items-center gap-3 text-xs text-text-muted">
          {#if canComment}
            <button
              class="hover:underline"
              type="button"
              disabled={busy}
              onclick={() => act(() => resolveComment(comment.id, !comment.resolvedAt))}
            >
              {comment.resolvedAt ? t('Unresolve comment') : t('Resolve comment')}
            </button>
          {/if}
          {#if userId && comment.creatorId === userId}
            <button
              class="hover:underline"
              type="button"
              disabled={busy}
              onclick={() => (editing = comment.id)}
            >
              {t('Edit')}
            </button>
          {/if}
          {#if asking === comment.id}
            <span class="flex flex-wrap items-center gap-2 text-danger">
              {t('Are you sure you want to delete this comment?')}
              <button
                class="hover:underline"
                type="button"
                disabled={busy}
                onclick={() => {
                  asking = null;
                  return act(() => deleteComment(comment.id));
                }}
              >
                {t('Delete')}
              </button>
              <button
                class="text-text-muted hover:underline"
                type="button"
                onclick={() => (asking = null)}
              >
                {t('Cancel')}
              </button>
            </span>
          {:else}
            <button
              class="hover:underline"
              type="button"
              disabled={busy}
              onclick={() => (asking = comment.id)}
            >
              {t('Delete')}
            </button>
          {/if}
          <button class="hover:underline" type="button" onclick={() => copyLink(comment.id)}>
            {copied === comment.id ? t('Copied') : t('Copy link')}
          </button>
        </p>
      </li>
    {:else}
      <li class="text-sm text-text-muted">{t('No comments yet.')}</li>
    {/each}
  </ul>

  {#if canComment}
    {#key pageId}
      <div class="flex flex-col gap-2">
        <CommentEditor
          bind:this={composer}
          {spaceId}
          {userId}
          fail={(error) => (failure = errorText(error, t))}
          onsubmit={submit}
        />
        <span>
          <Button disabled={busy} onclick={submit}>
            {busy ? t('Loading...') : t('Add comment')}
          </Button>
        </span>
      </div>
    {/key}
  {/if}

  {#if failure}<Notice message={failure} />{/if}
</section>
