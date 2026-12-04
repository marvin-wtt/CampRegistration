import config from '#config/index';
import {
  webPath,
  type WebRouteName,
  type WebRouteParams,
} from '@camp-registration/common/routes';

export function generateUrl(
  path: string | string[],
  params: Record<string, string> = {},
) {
  const { origin } = config;
  const query = new URLSearchParams(params).toString();
  path = Array.isArray(path) ? path.join('/') : path.replace(/^\//, '');

  return `${origin}/${path}${query ? `?${query}` : ''}`;
}

/** The absolute URL of a frontend page; see `webRoutes` in common. */
export function generateWebUrl<Name extends WebRouteName>(
  name: Name,
  params: WebRouteParams<Name>,
  query?: Record<string, string>,
): string {
  return generateUrl(webPath(name, params), query);
}

export function generateApiUrl(path: string | string[]): string {
  return generateUrl(['api', 'v1', ...[path].flat()]);
}
