import type { Chat } from './services/chat';

export type ChatGroup = { key: string; label: string; chats: Chat[] };

const DAY = 24 * 60 * 60 * 1000;

const midnight = (moment: Date) => new Date(moment).setHours(0, 0, 0, 0);

export function groupChatsByAge(
  chats: Chat[],
  t: (key: string) => string,
  now: Date = new Date()
): ChatGroup[] {
  const today = midnight(now);
  const sections = [
    { since: today, key: 'today', label: t('Today') },
    { since: today - DAY, key: 'yesterday', label: t('Yesterday') },
    { since: today - 7 * DAY, key: 'last7', label: t('Previous 7 days') },
    { since: today - 30 * DAY, key: 'last30', label: t('Previous 30 days') },
    { since: -Infinity, key: 'older', label: t('Older') }
  ];

  const places = chats.map(({ updatedAt }) => {
    const time = Date.parse(updatedAt ?? '');
    return sections.findIndex(({ since }) => (Number.isNaN(time) ? -Infinity : time) >= since);
  });
  return sections
    .map(({ key, label }, at) => ({ key, label, chats: chats.filter((_, i) => places[i] === at) }))
    .filter((section) => section.chats.length > 0);
}

export function chatDate(
  value: string | null | undefined,
  language: string,
  now: Date = new Date()
): string {
  const moment = new Date(value ?? Number.NaN);
  if (Number.isNaN(moment.getTime())) return '';
  if (moment.getTime() >= midnight(now)) {
    return moment.toLocaleTimeString(language, { hour: 'numeric', minute: '2-digit' });
  }
  const year = moment.getFullYear() === now.getFullYear() ? undefined : 'numeric';
  return moment.toLocaleDateString(language, { day: 'numeric', month: 'short', year });
}
