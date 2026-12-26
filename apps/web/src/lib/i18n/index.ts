export type Dictionary = Record<string, string>;

export const FALLBACK_LOCALE = 'en-US';

export const LOCALE_NAMES: Record<string, string> = {
  'ar-AE': 'العربية',
  'de-DE': 'Deutsch',
  'en-US': 'English',
  'es-ES': 'Español',
  'fr-FR': 'Français',
  'it-IT': 'Italiano',
  'ja-JP': '日本語',
  'ko-KR': '한국어',
  'nl-NL': 'Nederlands',
  'pt-BR': 'Português',
  'ru-RU': 'Русский',
  'uk-UA': 'Українська',
  'zh-CN': '中文'
};

export const LOCALE_CODES = Object.keys(LOCALE_NAMES);

const loaded = new Map<string, Dictionary>();

type PluralForm = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';

export const PLURAL_FORMS: Record<string, readonly PluralForm[]> = {
  'ar-AE': ['zero', 'one', 'two', 'few', 'many', 'other'],
  'ru-RU': ['one', 'few', 'many', 'other'],
  'uk-UA': ['one', 'few', 'many', 'other']
};

const TWO_FORMS: readonly PluralForm[] = ['one', 'other'];

export type Direction = 'ltr' | 'rtl';

const RIGHT_TO_LEFT = new Set(['ar-AE']);

export function localeDirection(candidate: string | null | undefined): Direction {
  return RIGHT_TO_LEFT.has(normalizeLocale(candidate)) ? 'rtl' : 'ltr';
}

export type Values = Record<string, string | number>;

export function pluralForm(locale: string, count: number): PluralForm {
  const category = new Intl.PluralRules(locale).select(count);
  return (PLURAL_FORMS[locale] ?? TWO_FORMS).includes(category) ? category : 'other';
}

export function fill(template: string, values?: Values): string {
  if (!values) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (whole, name: string) =>
    name in values ? String(values[name]) : whole
  );
}

export function normalizeLocale(candidate: string | null | undefined): string {
  if (!candidate) return FALLBACK_LOCALE;
  if (candidate in LOCALE_NAMES) return candidate;
  const language = candidate.split('-')[0].toLowerCase();
  return (
    LOCALE_CODES.find((one) => one.split('-')[0].toLowerCase() === language) ?? FALLBACK_LOCALE
  );
}

export function acceptedLocale(header: string | null | undefined): string | null {
  const wanted = (header ?? '')
    .split(',')
    .map((part) => {
      const [code, ...rest] = part.trim().split(';');
      const quality = rest.map((one) => /^\s*q=([\d.]+)\s*$/.exec(one)?.[1]).find(Boolean);
      return { language: code.split('-')[0].toLowerCase(), code, quality: Number(quality ?? 1) };
    })
    .filter((one) => one.quality > 0)
    .sort((a, b) => b.quality - a.quality);
  const known = wanted.find(({ language }) =>
    LOCALE_CODES.some((one) => one.split('-')[0] === language)
  );
  return known ? normalizeLocale(known.code) : null;
}

export async function loadDictionary(
  candidate: string,
  fetcher: typeof fetch = fetch
): Promise<Dictionary> {
  const locale = normalizeLocale(candidate);
  const known = loaded.get(locale);
  if (known) return known;

  try {
    const response = await fetcher(`/locales/${locale}.json`);
    if (!response.ok) return {};
    const dictionary = (await response.json()) as Dictionary;
    loaded.set(locale, dictionary);
    return dictionary;
  } catch {
    return {};
  }
}

export function translate(
  dictionary: Dictionary,
  locale: string,
  key: string,
  values?: Values
): string {
  if (values && typeof values.count === 'number') {
    const plural = `${key}_${pluralForm(normalizeLocale(locale), values.count)}`;
    const found = dictionary[plural];
    if (found) return fill(found, values);
  }
  return fill(dictionary[key] ?? key, values);
}

export function translator(dictionary: Dictionary, locale: string) {
  return (key: string, values?: Values) => translate(dictionary, locale, key, values);
}
