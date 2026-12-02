import { useI18n } from 'vue-i18n';
import type { Translatable } from '@camp-registration/common/entities';
import { translate } from '@camp-registration/common/utils';

export function useObjectTranslation() {
  const { locale, fallbackLocale } = useI18n({
    useScope: 'global',
  });

  function to(value: Translatable | undefined | null): string {
    const fallback =
      typeof fallbackLocale.value === 'string' ? fallbackLocale.value : 'en';

    return translate(value, locale.value, fallback) ?? '';
  }

  /** Every distinct text, for where no single locale applies. */
  function toAll(value: Translatable | undefined | null): string {
    if (value == null) {
      return '';
    }

    return [...new Set(Object.values(value).filter(Boolean))].join(' / ');
  }

  return {
    to,
    toAll,
  };
}
