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

export function svelteNodeView(
  view: Component<NodeViewProps>,
  options: Options = {}
): NodeViewRenderer {
  return (props) => {
    const dom = document.createElement(options.inline ? 'span' : 'div');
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

    const refreshEditable = () => {
      untrack(() => {
        state.editable = props.editor.isEditable;
      });
    };
    props.editor.on('update', refreshEditable);

    const instance = mount(view, { target: dom, props: state });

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
        state.editable = props.editor.isEditable;
        return true;
      },

      selectNode() {
        state.selected = true;
      },

      deselectNode() {
        state.selected = false;
      },

      stopEvent: () => !options.content,
      ignoreMutation: (mutation) =>
        options.content ? !contentDOM || !contentDOM.contains(mutation.target) : true,

      destroy() {
        props.editor.off('update', refreshEditable);
        void unmount(instance);
      }
    };
  };
}
