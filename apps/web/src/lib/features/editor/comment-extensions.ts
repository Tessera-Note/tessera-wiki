import { StarterKit } from '@tiptap/starter-kit';
import { Placeholder } from '@tiptap/extension-placeholder';
import { LinkExtension, Mention } from '@tessera/editor-ext';
import type { AnyExtension } from '@tiptap/core';
import { svelteNodeView } from './node-view.svelte';
import MentionView from './views/MentionView.svelte';

const MentionNode = (Mention as never as { extend: (config: object) => unknown }).extend({
  addNodeView: () => svelteNodeView(MentionView as never, { inline: true })
});

export function commentExtensions(placeholder: string): AnyExtension[] {
  return [
    StarterKit.configure({
      link: false,
      gapcursor: false,
      dropcursor: false
    }),
    Placeholder.configure({ placeholder }),
    LinkExtension.configure({ openOnClick: false }),
    MentionNode
  ] as AnyExtension[];
}
