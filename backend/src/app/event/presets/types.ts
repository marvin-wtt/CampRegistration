import type { AppLocale } from '@inscriva/common/locales';
import type {
  HideableNavigationItem,
  SETTING_KEYS,
} from '@inscriva/common/settings';

type MessageTemplateTrigger =
  | 'registration_submitted'
  | 'registration_confirmed'
  | 'registration_waitlisted'
  | 'registration_waitlist_accepted'
  | 'registration_updated'
  | 'registration_canceled'
  | 'payment_received';

interface PresetMessageTemplate {
  subject: Record<AppLocale, string>;
  body: Record<AppLocale, string>;
}

export type PresetMessageTemplates = Record<
  MessageTemplateTrigger,
  PresetMessageTemplate
>;

export interface EventPreset {
  form: Record<string, unknown>;
  tableTemplates: Record<string, unknown>[];
  messageTemplates: PresetMessageTemplates;
  themes: Record<string, unknown>;
  settings?: Partial<
    Record<
      typeof SETTING_KEYS.NAVIGATION,
      { hiddenItems: HideableNavigationItem[] }
    >
  >;
}
