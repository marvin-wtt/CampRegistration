import { z } from 'zod';
import { DEFAULT_APP_NAME } from '@inscriva/common/brand';

export const MainEnvSchema = z.object({
  NODE_ENV: z.enum(['production', 'development', 'test']),
  APP_PORT: z.coerce
    .number()
    .min(0)
    .max(65535)
    .describe('The port on which is app listens')
    .default(8000),
  APP_URL: z.url().describe('URL, where the app is hosted.'),
  APP_NAME: z
    .string()
    .describe('The name of the app.')
    .default(DEFAULT_APP_NAME),
  SENTRY_DSN: z.url().optional().describe('Sentry DSN for error tracking.'),
  ERROR_TRACKING_DRIVERS: z
    .string()
    .optional()
    .describe(
      'Comma-separated list of error tracker drivers to report faults to. ' +
        'Every listed driver receives every reported fault. ' +
        'Unset disables error reporting entirely.',
    )
    .meta({ examples: ['sentry'] }),
  LOG_LEVEL: z
    .enum(['error', 'warn', 'info', 'http', 'debug'])
    .optional()
    .describe('Override the default log level.'),
  LOG_FILES: z
    .stringbool()
    .default(false)
    .describe(
      'Also write rotating log files to `logs/`. Console logging is always on.',
    ),
  RATE_LIMIT_DISABLED: z
    .stringbool()
    .default(false)
    .describe('Disable IP rate limiting. Opt-in override for e2e tests.'),
  TRUST_PROXY: z
    .string()
    .default('loopback, linklocal, uniquelocal')
    .describe(
      "Express's `trust proxy`: `true`, `false`, a hop count, or " +
        'comma-separated addresses/subnets of the reverse proxies whose ' +
        '`X-Forwarded-For` is trusted.',
    ),
  SURVEYJS_LICENSE_KEY: z
    .string()
    .optional()
    .describe('SurveyJS license key, served to the form editor at runtime.'),
});
