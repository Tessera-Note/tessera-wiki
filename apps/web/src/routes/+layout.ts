import { loadDictionary, normalizeLocale } from '$lib/i18n';
import type { LayoutLoad } from './$types';

export const load: LayoutLoad = async ({ data, url, fetch }) => {
  const wanted =
    data?.session?.user.locale ??
    url.searchParams.get('locale') ??
    data?.accepted ??
    browserLocale();
  const locale = normalizeLocale(wanted);
  return { ...data, locale, dictionary: await loadDictionary(locale, fetch) };
};

function browserLocale(): string | null {
  return typeof navigator === 'undefined' ? null : navigator.language;
}
