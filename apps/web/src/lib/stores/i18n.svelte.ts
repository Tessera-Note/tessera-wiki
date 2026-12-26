import { setBlockLabels, setMediaErrorLabels, setTableSortLabels } from '@tessera/editor-ext';
import {
  FALLBACK_LOCALE,
  loadDictionary,
  localeDirection,
  normalizeLocale,
  translator
} from '$lib/i18n';
import type { Dictionary } from '$lib/i18n';

class LocaleStore {
  current = $state<string>(FALLBACK_LOCALE);
  dictionary = $state<Dictionary>({});

  apply(locale: string, dictionary: Dictionary) {
    const wanted = normalizeLocale(locale);
    this.current = wanted;
    this.dictionary = dictionary;
    if (typeof document !== 'undefined') {
      document.documentElement.lang = wanted;
      document.documentElement.dir = localeDirection(wanted);
    }
    this.#publishEditorLabels(dictionary, wanted);
  }

  #publishEditorLabels(dictionary: Dictionary, locale: string) {
    const t = translator(dictionary, locale);
    setMediaErrorLabels({
      missing: t('This file no longer exists. It may have been deleted.'),
      forbidden: t("You don't have access to this file."),
      failed: t('Failed to load this file.')
    });
    setTableSortLabels({
      ascending: t('Sort ascending'),
      descending: t('Sort descending'),
      clear: t('Clear sort')
    });
    setBlockLabels({
      toggle: t('Toggle block'),
      copyLink: t('Copy link'),
      copied: t('Copied')
    });
  }

  async set(candidate: string | null | undefined) {
    const locale = normalizeLocale(candidate);
    this.apply(locale, await loadDictionary(locale));
  }

  get t() {
    return translator(this.dictionary, this.current);
  }
}

export const locale = new LocaleStore();
