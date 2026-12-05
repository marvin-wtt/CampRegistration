# Inscriva Backend

`@inscriva/api` — the REST API of the Inscriva event registration platform. It
serves the built frontend and provides endpoints for organizations, events and
their registrations, forms, files, rooms and beds, program and chore planning,
tasks, finances (incomes, expenses, payments, payouts), email templates and
delivery, newsletters, privacy notices and data retention, audit logs, and
administration. Live updates are streamed to open clients over Server-Sent Events.

## Technologies

- **Node.js** v24+ with **TypeScript** (ESM)
- **Express 5** — web framework
- **Prisma ORM** — database access and migrations (MySQL / MariaDB)
- **InversifyJS** — dependency injection
- **Job queues** — driver-based (`database` or Redis-backed BullMQ), with a
  croner scheduler for recurring jobs
- **Passport.js** + JWT — authentication, with TOTP 2FA
- **Zod** — schema validation
- **Nodemailer** + **MJML** — email sending and templating
- **Winston** — logging
- **Vitest** + **Supertest** — testing

## Prerequisites

- Node.js `>=24`
- MySQL >= 8.0.1 or MariaDB >= 10.6
- Redis 7 — optional, only required when `QUEUE_DRIVER=redis`

The easiest way to get the database, a dev mail server (and optionally Redis)
running is the Docker Compose setup documented in the
[root README](../README.md#local-services).

## Setup

The [root README](../README.md#getting-started) walks through the full setup.
For the backend alone, from the repository root:

```bash
npm install
docker compose -f backend/docker-compose.yml --profile dev up -d
cp backend/.env.dev backend/.env
npm run build --workspace common
npm run migrate --workspace backend
npm run db:seed --workspace backend
```

## Configuration

The application is configured through environment variables. Key variables
include:

- `APP_PORT`, `APP_URL` — application host configuration
- `APP_NAME` — the product name in emails, the TOTP issuer, link previews and
  the web UI (injected into the served SPA shell at runtime; no rebuild needed).
  Defaults to `Inscriva`. The brand color is not configurable: it is
  `BRAND_SOURCE_COLOR` in `common/src/brand`, shared by the web theme and emails
- `DATABASE_URL` — MySQL / MariaDB connection string
- `SHADOW_DATABASE_URL` — shadow database used by Prisma migrations
- `JWT_SECRET`, `CSRF_SECRET`, `TOTP_RECOVERY_CODE_SECRET` — security secrets
  (generate fresh values with `npm run secrets:generate`)
- `QUEUE_DRIVER` — queue backend (`database` or `redis`)
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USERNAME`, `SMTP_PASSWORD` —
  email server configuration; `SMTP_USERNAME` is the SMTP auth identity and may
  differ from `EMAIL_FROM`
- `EMAIL_FROM`, `EMAIL_REPLY_TO`, `EMAIL_ADMIN` — email addresses
- `EMAIL_ENVELOPE_FROM` — envelope sender (return-path) used for bounce
  handling; defaults to `EMAIL_FROM`
- `TRUST_PROXY` — which reverse proxies may report the client IP; the default
  trusts proxies on private networks
- `SURVEYJS_LICENSE_KEY` — license key for the form editor, served to the
  frontend at runtime
- `CAPTCHA_DRIVER` — bot protection for signup, forgot password, event
  registrations and the contact form (`turnstile`; unset disables it). With
  `turnstile`, set `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET` and optionally
  `TURNSTILE_HOSTNAMES` (defaults to the hostname of `APP_URL`). The frontend
  picks up the driver and site key from `GET /api/v1/captcha`.

[`.env.example`](./.env.example) documents every option; `.env.dev` is a
working configuration for the local Docker services. Deploying? See
[Self-hosting](../docs/self-hosting.md).

## Development

```bash
npm run dev
```

This compiles the MJML email templates (in watch mode) and starts the server with
hot reloading. The dev server also generates the Prisma client as part of the
build step.

### Linting and Formatting

```bash
npm run lint        # Run ESLint
npm run lint:fix    # Fix lint issues
npm run format      # Format with Prettier
```

## Database

Prisma manages the schema and migrations. The schema lives in
`prisma/schema.prisma`.

```bash
npm run db:migrate   # Apply migrations (prisma migrate deploy)
npm run migrate      # Apply schema + data migrations
npm run db:seed      # Seed initial data
npm run db:reset     # DESTRUCTIVE — drops and recreates the schema
npm run db:studio    # Open Prisma Studio (database GUI)
```

> Primary keys are **ULID strings** (26 chars), never integers. Multilingual
> fields are stored as **JSON columns**. After changing `schema.prisma`, run
> `prisma migrate dev`. Never edit a migration that has already been applied;
> data migrations are described in
> [`prisma/data-migrations/README.md`](./prisma/data-migrations/README.md).

## Testing

```bash
npm run test         # Unit and integration tests, with merged coverage
npm run test:unit    # Unit tests
npm run test:int     # Integration tests
npm run test:unit:ui # Unit tests with the Vitest UI
npm run test:int:ui  # Integration tests with the Vitest UI
```

- **Unit tests** mock dependencies (`vitest-mock-extended`) and perform no real
  I/O.
- **Integration tests** require MariaDB on port 3307
  (`docker compose -f docker-compose.yml --profile test up -d`). They run in parallel, one database per
  Vitest worker: before the suite, `tests/integration/global-setup.ts` recreates
  and migrates `<database>_1` … `<database>_N` next to the database named in
  `DATABASE_URL` (port 3307), so that user needs CREATE and DROP on them. Set
  `INTEGRATION_WORKERS=1` to run serially.

## Building for Production

```bash
npm run build       # Generate Prisma client, compile TypeScript, build email views
npm run production   # Run the production build
```

## Architecture

Each feature is an `AppModule` in `src/app/<feature>/` that binds its services,
registers routes, permissions and recurring jobs through lifecycle hooks;
cross-cutting mechanisms (database, queues, scheduler, mail, realtime) are
`CoreModule`s in `src/core/`. A request flows
`Router → Controller → Service → Prisma`:

- Services are `@injectable()` singletons, injected by class
  (`@inject(EventService)`).
- Routers extend `ModuleRouter` and bind route params to models
  (`:eventId` → `Event`).
- Services throw `ApiError`; a central error middleware builds the response.
- Authorization uses scoped RBAC guards, never ad-hoc role checks. System
  roles are `USER` and `ADMIN`; permissions are scoped to an event, a
  newsletter or an organization.
- Emails are MJML templates in `src/views/emails/`, sent through `Mailable`s.
  In development MailDev catches them at http://localhost:1080.
- `#app/*`, `#core/*`, … map to `src/*` (the `imports` field in `package.json`).

[`CLAUDE.md`](./CLAUDE.md) documents these conventions in depth.

## License

Licensed under the [GNU Affero General Public License v3.0](../LICENSE)
(AGPL-3.0-only).
