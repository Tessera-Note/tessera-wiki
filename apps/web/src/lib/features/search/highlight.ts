const BOLD_OPEN = '&lt;b&gt;';
const BOLD_CLOSE = '&lt;/b&gt;';

export function highlightHtml(raw: string | null | undefined): string {
  if (!raw) return '';
  const escaped = raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
  return escaped.replaceAll(BOLD_OPEN, '<b>').replaceAll(BOLD_CLOSE, '</b>');
}
