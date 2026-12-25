import { createRequire } from 'node:module';

import { markdownToHtml } from './extensions.js';

const require = createRequire(import.meta.url);

const WITHOUT_TEXT = new Set(['Scanned', 'ImageBased']);

export const PDF_EMPTY = 'pdf_empty';
export const PDF_UNREADABLE = 'pdf_unreadable';
export const PDF_NO_TEXT_LAYER = 'pdf_no_text_layer';

export async function htmlFromPdf(base64, parser) {
  const bytes = Buffer.from(base64 || '', 'base64');
  if (!bytes.length) throw new Error(PDF_EMPTY);

  const processPdf = parser ?? require('@firecrawl/pdf-inspector').processPdf;

  let parsed;
  try {
    parsed = processPdf(bytes);
  } catch {
    throw new Error(PDF_UNREADABLE);
  }

  const markdown = (parsed?.markdown ?? '').trim();
  if (WITHOUT_TEXT.has(parsed?.pdfType) || !markdown) {
    throw new Error(PDF_NO_TEXT_LAYER);
  }

  return await markdownToHtml(markdown);
}
