export type Dictionary = Record<string, string>;

export const FALLBACK_LOCALE = 'en-US';

export const LOCALE_NAMES: Record<string, string> = {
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

const SLAVIC = new Set(['ru-RU', 'uk-UA']);

export type Values = Record<string, string | number>;

export function pluralForm(locale: string, count: number): 'one' | 'few' | 'many' | 'other' {
  const category = new Intl.PluralRules(locale).select(count);
  if (SLAVIC.has(locale)) {
    return category === 'one' || category === 'few' || category === 'many' ? category : 'other';
  }
  return category === 'one' ? 'one' : 'other';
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
