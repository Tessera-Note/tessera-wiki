<script lang="ts">
  import { onDestroy, onMount, untrack } from 'svelte';
  import type { Editor } from '@tiptap/core';
  import { locale } from '$lib/stores/i18n.svelte';
  import { commentExtensions } from './comment-extensions';
  import { Suggest } from './menus/suggest.svelte';
  import { EMOJI, MENTION } from './suggest';
  import SuggestMenu from './menus/SuggestMenu.svelte';

  type Props = {
    initial?: unknown;
    placeholder?: string;
    spaceId?: string | null;
    userId?: string | null;
    fail: (error: unknown) => void;
    onsubmit?: () => void;
    focused?: boolean;
  };
  const {
    initial,
    placeholder,
    spaceId = null,
    userId = null,
    fail,
    onsubmit,
    focused = false
  }: Props = $props();

  const t = $derived(locale.t);

  let host: HTMLDivElement;
  let editor: Editor | null = null;
  let suggest = $state<Suggest | null>(null);
  let ready = $state(false);

  export function content(): unknown {
    return editor?.getJSON() ?? null;
  }

  export function isEmpty(): boolean {
    return editor?.isEmpty ?? true;
  }

  export function clear(): void {
    editor?.commands.clearContent(true);
  }

  onMount(() => {
    let cancelled = false;

    void (async () => {
      const { Editor } = await import('@tiptap/core');
      if (cancelled) return;

      const made = new Editor({
        element: host,
        extensions: commentExtensions(placeholder ?? t('Write a comment')),
        content: (untrack(() => initial) as never) ?? undefined,
        autofocus: untrack(() => focused) && 'end',
        editorProps: {
          attributes: {
            class: 'tessera-comment focus:outline-none',
            'data-component': 'CommentEditor'
          }
        }
      });
      editor = made;
      ready = true;

      suggest = new Suggest({
        editor: made,
        pageId: '',
        spaceId,
        userId,
        locale: locale.current,
        translate: (key) => t(key),
        fail,
        rules: [MENTION, EMOJI]
      });

      made.on('transaction', () => untrack(() => suggest?.refresh()));
      made.view.dom.addEventListener('keydown', keydown, true);
    })();

    return () => {
      cancelled = true;
    };
  });

  function keydown(event: KeyboardEvent) {
    if (suggest?.keydown(event)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      onsubmit?.();
    }
  }

  onDestroy(() => {
    editor?.view.dom.removeEventListener('keydown', keydown, true);
    editor?.destroy();
  });
</script>

<div
  bind:this={host}
  class="min-h-16 rounded border border-border bg-surface px-3 py-2 text-sm"
></div>

{#if ready && suggest?.open}
  <SuggestMenu
    items={suggest.items}
    index={suggest.index}
    at={suggest.at}
    loading={suggest.loading}
    empty={suggest.empty}
    onpick={(_item, at) => suggest?.pick(at)}
    onhover={(at) => suggest?.hover(at)}
  />
{/if}
