// A module, so `declare global` augments the global scope.
export {};

declare global {
  namespace PrismaJson {
    type GenericObject = Record<string, unknown>;

    // Mirror `Translatable` and `PerGroup` in common/entities.
    type Translatable = Record<string, string>;
    type PerGroup<T> = T | Record<string, T>;

    type RegistrationEventData = Record<string, unknown[]>;

    type PrivacyNoticeContent =
      import('@inscriva/common/privacy').PrivacyNoticeContent;
    type PrivacyNoticeAddendum =
      import('@inscriva/common/privacy').PrivacyNoticeAddendum;
  }
}
