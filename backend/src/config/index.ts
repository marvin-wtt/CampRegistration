import { env } from '#config/environment';
import { appPath } from '#utils/paths';

interface S3Config {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle: boolean;
  objectPrefix?: string;
}

function hasS3Config(
  value: typeof env,
): value is typeof env &
  Required<
    Pick<
      typeof env,
      | 'S3_ENDPOINT'
      | 'S3_REGION'
      | 'S3_BUCKET'
      | 'S3_ACCESS_KEY_ID'
      | 'S3_SECRET_ACCESS_KEY'
    >
  > {
  return value.S3_ENDPOINT !== undefined;
}

function s3Config(): S3Config | undefined {
  if (!hasS3Config(env)) {
    return undefined;
  }

  return {
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    bucket: env.S3_BUCKET,
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    forcePathStyle: env.S3_FORCE_PATH_STYLE ?? true,
    objectPrefix: env.S3_OBJECT_PREFIX,
  };
}

interface BounceImapConfig {
  host: string;
  port: number;
  secure: boolean;
  auth: {
    user?: string;
    pass?: string;
  };
}

function bounceImapConfig(): BounceImapConfig | undefined {
  if (!env.EMAIL_BOUNCE_IMAP_HOST) {
    return undefined;
  }

  return {
    host: env.EMAIL_BOUNCE_IMAP_HOST,
    port: env.EMAIL_BOUNCE_IMAP_PORT,
    secure: env.EMAIL_BOUNCE_IMAP_SECURE,
    auth: {
      user: env.EMAIL_BOUNCE_IMAP_USERNAME,
      pass: env.EMAIL_BOUNCE_IMAP_PASSWORD,
    },
  };
}

interface MailjetConfig {
  apiKey: string;
  apiSecret: string;
  webhookSecret?: string;
}

function mailjetConfig(): MailjetConfig | undefined {
  if (!env.MAILJET_API_KEY || !env.MAILJET_API_SECRET) {
    return undefined;
  }

  return {
    apiKey: env.MAILJET_API_KEY,
    apiSecret: env.MAILJET_API_SECRET,
    webhookSecret: env.MAILJET_WEBHOOK_SECRET,
  };
}

interface AzureTranslationConfig {
  key: string;
  region: string;
  endpoint: string;
}

interface DeepLTranslationConfig {
  key: string;
  url: string;
}

interface GoogleTranslationConfig {
  key: string;
}

function azureTranslationConfig(): AzureTranslationConfig | undefined {
  if (!env.AZURE_TRANSLATOR_KEY || !env.AZURE_TRANSLATOR_REGION) {
    return undefined;
  }

  return {
    key: env.AZURE_TRANSLATOR_KEY,
    region: env.AZURE_TRANSLATOR_REGION,
    endpoint: env.AZURE_TRANSLATOR_ENDPOINT,
  };
}

function deeplTranslationConfig(): DeepLTranslationConfig | undefined {
  if (!env.DEEPL_API_KEY) {
    return undefined;
  }

  return {
    key: env.DEEPL_API_KEY,
    url:
      env.DEEPL_API_URL ??
      (env.DEEPL_API_KEY.endsWith(':fx')
        ? 'https://api-free.deepl.com'
        : 'https://api.deepl.com'),
  };
}

function googleTranslationConfig(): GoogleTranslationConfig | undefined {
  if (!env.GOOGLE_TRANSLATE_API_KEY) {
    return undefined;
  }

  return {
    key: env.GOOGLE_TRANSLATE_API_KEY,
  };
}

interface TurnstileConfig {
  siteKey: string;
  secret: string;
  hostnames: string[];
}

function turnstileConfig(): TurnstileConfig | undefined {
  if (!env.TURNSTILE_SITE_KEY || !env.TURNSTILE_SECRET) {
    return undefined;
  }

  const hostnames = env.TURNSTILE_HOSTNAMES?.split(',')
    .map((hostname) => hostname.trim().toLowerCase())
    .filter(Boolean);

  return {
    siteKey: env.TURNSTILE_SITE_KEY,
    secret: env.TURNSTILE_SECRET,
    hostnames: hostnames?.length ? hostnames : [new URL(env.APP_URL).hostname],
  };
}

function trustProxy(value: string): boolean | number | string {
  if (value === 'true' || value === 'false') {
    return value === 'true';
  }

  return /^\d+$/.test(value) ? Number(value) : value;
}

const config = {
  env: env.NODE_ENV,
  appName: env.APP_NAME,
  port: env.APP_PORT,
  origin: env.APP_URL,
  trustProxy: trustProxy(env.TRUST_PROXY.trim()),
  surveyJsLicenseKey: env.SURVEYJS_LICENSE_KEY,
  database: {
    url: env.DATABASE_URL,
  },
  jwt: {
    secret: env.JWT_SECRET,
    accessExpirationMinutes: env.TOKEN_EXPIRATION_ACCESS,
    refreshExpirationDays: env.TOKEN_EXPIRATION_REFRESH,
    resetPasswordExpirationMinutes: env.TOKEN_EXPIRATION_RESET_PASSWORD,
    verifyEmailExpirationMinutes: env.TOKEN_EXPIRATION_VERIFY_EMAIL,
  },
  email: {
    driver: env.EMAIL_DRIVER,
    from: env.EMAIL_FROM,
    replyTo: env.EMAIL_REPLY_TO,
    envelopeFrom: env.EMAIL_ENVELOPE_FROM ?? env.EMAIL_FROM,
    admin: env.EMAIL_ADMIN,
    smtp: {
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: {
        user: env.SMTP_USERNAME,
        pass: env.SMTP_PASSWORD,
      },
    },
    bounce: bounceImapConfig(),
    mailjet: mailjetConfig(),
  },
  storage: {
    location: env.STORAGE_LOCATION,
    tmpDir: appPath(env.TMP_DIR),
    uploadDir: appPath(env.UPLOAD_DIR),
    staticDir: appPath(env.STATIC_DIR),
    maxFileSize: env.MAX_FILE_SIZE,
    encryptionKeys: env.STORAGE_ENCRYPTION_KEYS,
    s3: s3Config(),
  },
  csrf: {
    secret: env.CSRF_SECRET,
  },
  totp: {
    recoveryCodeSecret: env.TOTP_RECOVERY_CODE_SECRET,
  },
  redis: {
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    password: env.REDIS_PASSWORD,
    db: env.REDIS_DB,
    username: env.REDIS_USERNAME,
  },
  queue: {
    driver: env.QUEUE_DRIVER,
  },
  realtime: {
    // A redis queue implies a multi-instance deployment, where realtime must
    // fan out across processes too.
    driver:
      env.REALTIME_DRIVER ??
      (env.QUEUE_DRIVER === 'redis' ? ('redis' as const) : ('memory' as const)),
  },
  translation: {
    driver: env.TRANSLATION_DRIVER,
    azure: azureTranslationConfig(),
    deepl: deeplTranslationConfig(),
    google: googleTranslationConfig(),
  },
  errorTracking: {
    drivers:
      env.ERROR_TRACKING_DRIVERS?.split(',')
        .map((driver) => driver.trim())
        .filter(Boolean) ?? [],
    sentry: {
      dsn: env.SENTRY_DSN,
    },
  },
  log: {
    level: env.LOG_LEVEL,
    files: env.LOG_FILES,
  },
  rateLimit: {
    disabled: env.RATE_LIMIT_DISABLED,
    // Counters must be shared once there are several instances; whenever
    // Redis is configured, they are.
    store: env.REDIS_HOST ? ('redis' as const) : ('memory' as const),
  },
  captcha: {
    driver: env.CAPTCHA_DRIVER,
    turnstile: turnstileConfig(),
  },
};

export type StorageConfig = (typeof config)['storage'];
export type AppConfig = typeof config;

export default config;
