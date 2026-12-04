import type { MessageTemplate } from '@camp-registration/common/entities';

/**
 * Whether a registration of `group` gets a mail for `trigger`. Unknown
 * templates (`null`) count as yes: otherwise a dialog hides the "send email"
 * choice and the backend sends one without asking.
 */
export function hasTemplateForTrigger(
  templates: MessageTemplate[] | null,
  trigger: string,
  group: string | null,
): boolean {
  if (templates === null) {
    return true;
  }

  return templates
    .filter((template) => template.trigger === trigger && !template.paused)
    .some(
      (template) =>
        group === null || template.group === null || template.group === group,
    );
}
