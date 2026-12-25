import type { Editor } from '@tiptap/core';
import { createBase } from '$lib/features/base/services/bases';
import { ACCEPT, pickFile, uploadAndInsert, type MediaKind } from './upload';

export type BlockActions = {
  upload: (kind: MediaKind) => void;
  createBase: (template?: 'kanban') => void;
};

export function blockActions(
  editor: Editor,
  pageId: string,
  fail: (error: unknown) => void
): BlockActions {
  return {
    upload(kind) {
      void (async () => {
        const file = await pickFile(ACCEPT[kind]);
        if (!file) return;
        try {
          await uploadAndInsert(editor, pageId, kind, file);
        } catch (error) {
          fail(error);
        }
      })();
    },

    createBase(template) {
      void (async () => {
        try {
          const { id } = await createBase({ parentPageId: pageId, template });
          editor.chain().focus().insertBaseEmbed({ pageId: id }).run();
        } catch (error) {
          fail(error);
        }
      })();
    }
  };
}
