import type { Notification } from './services/notifications';

const PHRASES: Record<string, string> = {
  'comment.created': '<bold>{{name}}</bold> left a comment on a page',
  'comment.resolved': '<bold>{{name}}</bold> resolved a comment',
  'comment.user_mention': 'A comment by <bold>{{name}}</bold> mentions you',
  'page.user_mention': 'A page edited by <bold>{{name}}</bold> mentions you',
  'page.updated': '<bold>{{name}}</bold> updated a page',
  'page.verified': '<bold>{{name}}</bold> verified a page',
  'page.approval_requested': '<bold>{{name}}</bold> asks you to approve a page',
  'page.approval_rejected': '<bold>{{name}}</bold> asks to correct a page before it is approved',
  'page.verification_expiring': 'Page verification expires soon',
  'page.verification_expired': 'Page verification has expired'
};

const GRANTED = {
  write: '<bold>{{name}}</bold> now lets you edit a page',
  read: '<bold>{{name}}</bold> now lets you read a page'
};

export function messageKey({ type, data }: Notification): string {
  if (type === 'page.permission_granted') {
    return data?.access === 'writer' ? GRANTED.write : GRANTED.read;
  }
  return Object.hasOwn(PHRASES, type) ? PHRASES[type] : '';
}

export function splitBold(text: string): [string, string, string] {
  const open = text.indexOf('<bold>');
  const close = text.indexOf('</bold>');
  if (open === -1 || close === -1 || close < open) return [text, '', ''];
  return [
    text.slice(0, open),
    text.slice(open + '<bold>'.length, close),
    text.slice(close + '</bold>'.length)
  ];
}
