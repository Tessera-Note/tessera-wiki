import type { Editor } from '@tiptap/core';
import { ApiError } from '$lib/api/client';
import {
  fetchImageUrl,
  uploadPageFile,
  type Attachment
} from '$lib/features/page/services/attachments';

export type MediaKind = 'image' | 'video' | 'audio' | 'pdf' | 'attachment';

export const ACCEPT: Record<MediaKind, string> = {
  image: 'image/*',
  video: 'video/*',
  audio: 'audio/*',
  pdf: 'application/pdf',
  attachment: '*/*'
};

function fileUrl(attachment: Attachment): string {
  return `/api/files/${attachment.id}/${encodeURIComponent(attachment.fileName)}`;
}

export function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.addEventListener('change', () => resolve(input.files?.[0] ?? null), { once: true });
    input.click();
  });
}

export function insertMedia(editor: Editor, kind: MediaKind, attachment: Attachment): void {
  const src = fileUrl(attachment);
  const size = attachment.fileSize ?? undefined;
  const chain = editor.chain().focus();

  if (kind === 'image') chain.setImage({ src, attachmentId: attachment.id, size }).run();
  else if (kind === 'video') chain.setVideo({ src, attachmentId: attachment.id, size }).run();
  else if (kind === 'audio') chain.setAudio({ src, attachmentId: attachment.id, size }).run();
  else if (kind === 'pdf')
    chain.setPdf({ src, name: attachment.fileName, attachmentId: attachment.id, size }).run();
  else
    chain
      .setAttachment({
        url: src,
        name: attachment.fileName,
        mime: attachment.mimeType ?? undefined,
        size,
        attachmentId: attachment.id
      })
      .run();
}

export async function uploadAndInsert(
  editor: Editor,
  pageId: string,
  kind: MediaKind,
  file: File
): Promise<void> {
  insertMedia(editor, kind, await uploadPageFile(file, pageId));
}

export type LinkPaste = 'image' | 'not-an-image';

export async function insertImageFromUrl(
  editor: Editor,
  pageId: string,
  url: string
): Promise<LinkPaste> {
  try {
    const attachment = await fetchImageUrl(pageId, url);
    insertMedia(editor, 'image', attachment);
    return 'image';
  } catch (error) {
    if (error instanceof ApiError && error.code === 'error.media.not_an_image') {
      return 'not-an-image';
    }
    throw error;
  }
}

export function kindOf(file: File): MediaKind {
  const mime = file.type;
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime === 'application/pdf') return 'pdf';
  return 'attachment';
}
