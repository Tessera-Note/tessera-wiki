<script lang="ts">
  import { IconGripVertical, IconPlus } from '@tabler/icons-svelte';
  import type { Editor } from '@tiptap/core';
  import { NodeSelection } from '@tiptap/pm/state';
  import type { Slice } from '@tiptap/pm/model';
  import { locale } from '$lib/stores/i18n.svelte';
  import { runsLeft } from './place';

  type Props = {
    editor: Editor;
    oninsert: (at: { left: number; rtl?: boolean; top: number; bottom: number }) => void;
  };
  const { editor, oninsert }: Props = $props();

  const t = $derived(locale.t);

  const WIDTH = 54;

  let handle: HTMLElement | undefined = $state();

  let target = $state<{
    pos: number;
    left: number;
    rtl: boolean;
    top: number;
    height: number;
  } | null>(null);

  function locate(under: { left: number; top: number }) {
    const view = editor.view;
    const found = view.posAtCoords(under);
    if (!found) {
      target = null;
      return;
    }

    const at = editor.state.doc.resolve(found.pos);
    const pos = at.depth > 0 ? at.before(1) : found.inside;
    if (pos < 0) {
      target = null;
      return;
    }

    const dom = view.nodeDOM(pos);
    if (!(dom instanceof HTMLElement)) {
      target = null;
      return;
    }

    const box = dom.getBoundingClientRect();
    const rtl = runsLeft(view.dom);
    const left = rtl ? box.right : box.left - WIDTH;
    target = { pos, left, rtl, top: box.top, height: box.height };
  }

  let point = { left: 0, top: 0 };
  let resting = false;

  function follow(event: MouseEvent) {
    resting = event.target instanceof Node && !!handle?.contains(event.target);
    if (resting) return;
    point = { left: event.clientX, top: event.clientY };
    locate(point);
  }

  $effect(() => {
    const again = () => {
      if (resting && target) locate(point);
    };
    editor.on('update', again);
    return () => editor.off('update', again);
  });

  function scrolled() {
    if (target && !editor.view.dragging) locate(point);
  }

  function select(pos: number): boolean {
    try {
      const selection = NodeSelection.create(editor.state.doc, pos);
      editor.view.dispatch(editor.state.tr.setSelection(selection));
      return true;
    } catch {
      return false;
    }
  }

  function choose() {
    if (target && select(target.pos)) editor.view.focus();
  }

  function dragstart(event: DragEvent) {
    if (!target || !event.dataTransfer) return;
    if (!select(target.pos)) {
      event.preventDefault();
      return;
    }

    const dom = editor.view.nodeDOM(target.pos);
    const slice: Slice = editor.state.selection.content();
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/html', '');
    if (dom instanceof HTMLElement) event.dataTransfer.setDragImage(dom, 0, 0);

    (editor.view as unknown as { dragging: { slice: Slice; move: boolean } | null }).dragging = {
      slice,
      move: true
    };
  }

  function dragend() {
    (editor.view as unknown as { dragging: unknown }).dragging = null;
  }
</script>

<svelte:window onmousemove={follow} onscrollcapture={scrolled} />

{#if target && editor.isEditable}
  <div
    data-component="DragHandle"
    bind:this={handle}
    dir={target.rtl ? 'rtl' : 'ltr'}
    class="fixed z-9 flex items-center gap-0.5 px-0.5"
    style:left="{target.left}px"
    style:top="{target.top}px"
    style:height="{Math.min(target.height, 28)}px"
  >
    <button
      class="flex h-6 w-6 items-center justify-center rounded text-text-muted opacity-60 hover:bg-surface-hover hover:opacity-100"
      type="button"
      title={t('Insert block')}
      aria-label={t('Insert block')}
      onclick={() =>
        target &&
        oninsert({
          left: target.rtl ? target.left + WIDTH - 2 : target.left + 2,
          rtl: target.rtl,
          top: target.top,
          bottom: target.top + 24
        })}
    >
      <IconPlus size={16} stroke={1.7} />
    </button>
    <button
      class="flex h-6 w-6 cursor-grab items-center justify-center rounded text-text-muted opacity-60 hover:bg-surface-hover hover:opacity-100"
      type="button"
      draggable="true"
      title={t('Drag to move')}
      aria-label={t('Drag to move')}
      ondragstart={dragstart}
      ondragend={dragend}
      onclick={choose}
    >
      <IconGripVertical size={16} stroke={1.7} />
    </button>
  </div>
{/if}
