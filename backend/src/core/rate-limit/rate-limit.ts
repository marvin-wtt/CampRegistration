import {
  rateLimit,
  ipKeyGenerator,
  type Options,
  type RateLimitRequestHandler,
} from 'express-rate-limit';
import type { Request } from 'express';
import config from '#config/index';
import { redisStore } from '#core/rate-limit/redis-store';

export type RateLimitPolicy = Omit<Partial<Options>, 'skip' | 'keyGenerator'>;

// Pinned here rather than inherited from express-rate-limit's own default, so
// an upstream change can't silently move every window in the app.
const DEFAULT_WINDOW_MS = 60 * 1000;

export function createRateLimiter(
  name: string,
  policy: RateLimitPolicy,
): RateLimitRequestHandler {
  return rateLimit({
    windowMs: DEFAULT_WINDOW_MS,
    ...policy,
    // In memory unless Redis is configured. A Redis outage lets requests
    // through rather than failing every one of them.
    ...(config.rateLimit.store === 'redis' && {
      store: redisStore(name),
      passOnStoreError: true,
    }),
    skip: () => config.rateLimit.disabled,
    keyGenerator: (req: Request) => `${name}:${ipKeyGenerator(req.ip ?? '')}`,
  });
}
