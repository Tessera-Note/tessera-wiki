import { mount, unmount, untrack } from 'svelte';
import type { Component } from 'svelte';
import type { Editor, NodeViewRenderer } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';

export type NodeViewProps = {
  node: ProseMirrorNode;
  attributes: Record<string, unknown>;
  selected: boolean;
  editable: boolean;
  editor: Editor;
  updateAttributes: (values: Record<string, unknown>) => void;
  position: () => number | undefined;
};

type Options = {
  inline?: boolean;
  content?: boolean;
  extra?: Record<string, unknown>;
};

const CONTROLS = [
  ...['a', 'button', 'input', 'textarea', 'select', 'label'],
  ...['video', 'audio', 'object', 'iframe', 'table'],
  ...['[contenteditable="true"]', '[role="dialog"]']
].join();

function inside(dom: HTMLElement, target: EventTarget | null, selector: string): Element | null {
  const found = target instanceof Element ? target.closest(selector) : null;
  return found && found !== dom && dom.contains(found) ? found : null;
}

export function svelteNodeView(
  view: Component<NodeViewProps>,
  options: Options = {}
): NodeViewRenderer {
  return (props) => {
    const dom: HTMLElement = document.createElement(options.inline ? 'span' : 'div');
    dom.setAttribute('data-node-view', props.node.type.name);
    if (options.inline) dom.style.display = 'inline-block';

    const state = $state<NodeViewProps>({
      ...options.extra,
      node: props.node,
      attributes: { ...props.node.attrs },
      selected: false,
      editable: props.editor.isEditable,
      editor: props.editor as Editor,
      position: () => (typeof props.getPos === 'function' ? props.getPos() : undefined),
      updateAttributes: (values) => {
        if (typeof props.getPos !== 'function') return;
        const position = props.getPos();
        if (position === undefined) return;
        props.editor
          .chain()
          .command(({ tr }) => {
            const current = tr.doc.nodeAt(position);
            if (!current) return false;
            tr.setNodeMarkup(position, undefined, {
              ...current.attrs,
              ...values
            });
            return true;
          })
          .run();
      }
    });

    let chosen = false;
    const refreshEditable = () => {
      untrack(() => {
        state.editable = props.editor.isEditable;
        state.selected = chosen && state.editable;
      });
    };
    props.editor.on('update', refreshEditable);

    const instance = mount(view, { target: dom, props: state });

    if (!options.content) {
      dom.addEventListener('mousedown', (event) => {
        const at = state.position();
        if (event.button !== 0 || at === undefined || !props.editor.isEditable) return;
        if (inside(dom, event.target, 'video, audio')) props.editor.commands.setNodeSelection(at);
      });
    }

    let pressed: EventTarget | null = null;
    dom.addEventListener('pointerdown', (event) => (pressed = event.target), true);
    dom.addEventListener('dragstart', (event) => {
      if (event.target === dom && inside(dom, pressed, '[role="dialog"]')) event.preventDefault();
    });

    let contentDOM: HTMLElement | undefined;
    if (options.content) {
      const slot = dom.querySelector<HTMLElement>('[data-node-view-content]');
      if (slot) contentDOM = slot;
      else {
        contentDOM = document.createElement(options.inline ? 'span' : 'div');
        dom.appendChild(contentDOM);
      }
    }

    return {
      dom,
      contentDOM,

      update(updated) {
        if (updated.type !== props.node.type) return false;
        state.node = updated;
        state.attributes = { ...updated.attrs };
        refreshEditable();
        return true;
      },

      selectNode() {
        chosen = true;
        refreshEditable();
      },

      deselectNode() {
        chosen = false;
        refreshEditable();
      },

      stopEvent: (event) =>
        !options.content &&
        (!props.editor.isEditable || inside(dom, event.target, CONTROLS) !== null),
      ignoreMutation: (mutation) =>
        options.content ? !contentDOM || !contentDOM.contains(mutation.target) : true,

      destroy() {
        props.editor.off('update', refreshEditable);
        void unmount(instance);
      }
    };
  };
}
