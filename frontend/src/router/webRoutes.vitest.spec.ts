import { describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { NON_INDEXED_PATHS, webRoutes } from '@camp-registration/common/routes';
import routes from './routes';

// The backend builds links from `webRoutes`; this keeps them pointing at pages
// that exist when the router changes.

const router = createRouter({ history: createMemoryHistory(), routes });

const sampleParams = (pattern: string): Record<string, string> =>
  Object.fromEntries(
    [...pattern.matchAll(/:(\w+)/g)].map(([, key]) => [key, `sample-${key}`]),
  );

describe('webRoutes', () => {
  it.each(Object.entries(webRoutes))(
    '%s matches the frontend route of that name',
    (name, pattern) => {
      const params = sampleParams(pattern);

      // Name and params still exist, and build the same path.
      expect(router.resolve({ name, params }).path).toBe(
        pattern.replace(/:(\w+)/g, (_, key: string) => `sample-${key}`),
      );
      // No other route shadows it.
      expect(router.resolve(router.resolve({ name, params }).path).name).toBe(
        name,
      );
    },
  );
});

describe('NON_INDEXED_PATHS', () => {
  const topLevelPaths = routes
    .map((route) => route.path)
    .filter((path) => path !== '/' && !path.startsWith('/:'));

  const covers = (prefix: string, path: string) =>
    path === prefix || path.startsWith(`${prefix}/`);

  it.each(topLevelPaths)('%s is kept out of search engines', (path) => {
    expect(NON_INDEXED_PATHS.some((prefix) => covers(prefix, path))).toBe(true);
  });

  it.each(NON_INDEXED_PATHS)('%s still names a route', (prefix) => {
    expect(topLevelPaths.some((path) => covers(prefix, path))).toBe(true);
  });
});
