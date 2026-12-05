import type { PublicConfig } from '@inscriva/common/shell';

/**
 * The deployment's public settings, rendered as JSON into
 * `<meta name="app-config">` like `appName`. A shell served unrendered, or
 * one without the tag, yields no settings.
 */
export function publicConfig(doc: Document = document): PublicConfig {
  const content = doc.querySelector<HTMLMetaElement>(
    'meta[name="app-config"]',
  )?.content;

  try {
    const parsed: unknown = JSON.parse(content ?? '');
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}
