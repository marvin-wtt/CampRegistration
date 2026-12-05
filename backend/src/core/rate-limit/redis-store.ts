import { Redis } from 'ioredis';
import { RedisStore, type RedisReply } from 'rate-limit-redis';
import config from '#config/index';
import logger from '#core/logger';

let client: Redis | undefined;

// One connection for every limiter, opened by the first one that needs it.
function redis(): Redis {
  if (!client) {
    client = new Redis({
      host: config.redis.host,
      port: config.redis.port,
      password: config.redis.password,
      username: config.redis.username,
      db: config.redis.db,
    });
    client.on('error', (error) => {
      logger.error('Rate limit store error', error);
    });
  }

  return client;
}

/**
 * Counters shared by every instance, so scaling out doesn't multiply the
 * limits. express-rate-limit refuses to share a store between limiters, hence
 * one per limiter, apart by prefix.
 */
export function redisStore(name: string): RedisStore {
  return new RedisStore({
    prefix: `rate-limit:${name}:`,
    sendCommand: (command: string, ...args: string[]) =>
      redis().call(command, ...args) as Promise<RedisReply>,
  });
}
