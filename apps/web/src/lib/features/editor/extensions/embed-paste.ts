import { Extension } from '@tiptap/core';
import { getEmbedUrlAndProvider } from '@tessera/editor-ext';
import { Plugin, PluginKey } from '@tiptap/pm/state';

export function embedFromLink(raw: string): { src: string; provider: string } | null {
  const text = raw.trim();
  if (!text || /\s/.test(text)) return null;

  try {
    const address = new URL(text);
    if (address.protocol !== 'http:' && address.protocol !== 'https:') return null;
  } catch {
    return null;
  }

  const found = getEmbedUrlAndProvider(text);
  if (!found || found.provider === 'iframe') return null;
  return { src: found.embedUrl, provider: found.provider };
}

export const EmbedPaste = Extension.create({
  name: 'embedPaste',
  priority: 120,

  addProseMirrorPlugins() {
    const { editor } = this;

    return [
      new Plugin({
        key: new PluginKey('embedPaste'),
        props: {
          handlePaste: (_view, event) => {
            if (!event.clipboardData) return false;
            if (editor.isActive('codeBlock')) return false;
            if (event.clipboardData.getData('text/html')) return false;

            const found = embedFromLink(event.clipboardData.getData('text/plain'));
            if (!found) return false;

            return editor
              .chain()
              .focus()
              .setEmbed({ provider: found.provider, src: found.src })
              .run();
          }
        }
      })
    ];
  }
});
