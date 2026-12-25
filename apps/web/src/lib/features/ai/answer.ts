import DOMPurify from 'dompurify';
import { markdownToHtml } from '@tessera/editor-ext';

function wikiPage(address: string): string | null {
  const [path] = address.split(/[?#]/, 1);
  const steps = path.split('/');
  const start = steps.findIndex(
    (step, at) => at > 0 && step === 's' && steps[at + 1] && steps[at + 2] === 'p' && steps[at + 3]
  );
  return start < 0 ? null : `/${steps.slice(start, start + 4).join('/')}`;
}

const ALLOWED_TAGS = [
  'p',
  'br',
  'strong',
  'em',
  's',
  'del',
  'code',
  'pre',
  'blockquote',
  'a',
  'ul',
  'ol',
  'li',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td'
];

function direct(link: HTMLAnchorElement): void {
  const address = link.getAttribute('href') ?? '';
  const page = wikiPage(address);
  if (page) {
    link.setAttribute('href', page);
  } else if (/^https?:\/\//.test(address)) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
}

export function answerHtml(markdown: string): string {
  const rendered = markdownToHtml(markdown ?? '');
  if (typeof rendered !== 'string') return '';

  const box = document.createElement('div');
  box.append(
    DOMPurify.sanitize(rendered, {
      ALLOWED_TAGS,
      ALLOWED_ATTR: ['href', 'title', 'class', 'data-type', 'data-checked'],
      RETURN_DOM_FRAGMENT: true
    })
  );
  box.querySelectorAll('a').forEach(direct);
  return box.innerHTML;
}
