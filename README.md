<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="frontend/src/assets/brand/horizontal-dark.svg">
    <img src="frontend/src/assets/brand/horizontal-light.svg" alt="Inscriva" height="80">
  </picture>
</h1>

An open-source platform for national and international event registrations —
camps, seminars, workshops, youth exchanges, and similar events. Inscriva takes an
event from its public registration page through to the last payout: custom
registration forms, participant management, rooms, program and chore planning,
finances, email, and newsletters, all in multiple languages.

## Features

- **Organizations** — events and newsletters belong to an organization with its own
  members and privacy notice. Organizations are verified by system administrators
  before their events go public or take registrations.
- **Custom registration forms** — built in a visual [SurveyJS](https://surveyjs.io/)
  editor with event-specific questions (address, country, date of birth, role),
  event variables, age limits, waiting lists, and form-driven pricing.
- **International events** — one group per participating country, each with its
  own organizer, contact, participant limit, and files; registration pages, forms,
  and emails are translated per locale (English, German, French, Czech, Polish).
- **Participant management** — configurable registration tables with print
  layouts, waiting lists, file uploads, and live updates across open sessions.
- **Planning** — room and bed assignment, a program planner with weather
  alternatives and a public program page, chore rosters, and tasks.
- **Finances** — incomes, expenses, payments, and payouts with categories and
  printable payout slips.
- **Communication** — templated emails to registrants, automatic registration
  messages, a contact form, and newsletters with double opt-in subscriptions.
- **Team & access control** — event-scoped roles (director, coordinator,
  treasurer, counselor, viewer), newsletter and organization roles, two-factor
  authentication, and an audit log.
- **Privacy** — GDPR privacy notices built from the data a form collects,
  retention deadlines with reminders and deletion, and encryption of stored files.
- **Administration** — user, organization, event, and newsletter moderation,
  legal pages, queue monitoring, and audited admin access.

## Repository Structure

This is an [npm workspaces](https://docs.npmjs.com/cli/using-npm/workspaces)
monorepo with four packages:

| Package                   | Description                                                           |
| ------------------------- | --------------------------------------------------------------------- |
| [`common/`](./common)     | Shared TypeScript types, entities, form definitions, and permissions. |
| [`backend/`](./backend)   | Node.js / Express 5 REST API (Prisma, InversifyJS, job queues).       |
| [`frontend/`](./frontend) | Vue 3 / Quasar SPA (Pinia, SurveyJS, vue-i18n).                       |
| [`e2e/`](./e2e)           | Playwright end-to-end tests.                                          |

> **Build order matters:** `common` must be built before `backend` and
> `frontend`. The root `build` script handles this for you.

## Prerequisites

- Node.js `>=24`
- npm 10+
- MySQL >= 8.0.1 or MariaDB >= 10.6 (for the backend) — see
  [Local Services](#local-services) for a Docker setup
- Redis 7 — optional, only required when the backend uses `QUEUE_DRIVER=redis`

## Getting Started

1. **Install dependencies** (from the repository root):

   ```bash
   npm install
   ```

2. **Start the local services** — MariaDB, MailDev, PhpMyAdmin and Redis (see
   [Local Services](#local-services)):

   ```bash
   docker compose -f backend/docker-compose.yml --profile dev up -d
   ```

3. **Configure the backend.** `.env.dev` is a ready-made configuration for
   these services; [`backend/.env.example`](./backend/.env.example) documents
   every option. The frontend has no configuration of its own.

   ```bash
   cp ./backend/.env.dev ./backend/.env
   ```

4. **Build all workspaces** (`common` first, which the script handles):

   ```bash
   npm run build
   ```

5. **Set up the database:** apply the schema and data migrations, then load
   the development seed. Its accounts, including a system administrator, are
   listed in the [seed README](./backend/prisma/seeders/README.md).

   ```bash
   npm run migrate --workspace backend
   npm run db:seed --workspace backend
   ```

6. **Start the dev servers** in separate terminals. The frontend opens in the
   browser and proxies API requests to the backend.

   ```bash
   npm run dev --workspace backend
   npm run dev --workspace frontend
   ```

## Local Services

`backend/docker-compose.yml` provisions the services the backend depends on:

| Service    | Port                    | Notes                                    |
| ---------- | ----------------------- | ---------------------------------------- |
| MariaDB    | 3306                    | Dev database                             |
| MailDev    | 1080 (web), 1025 (SMTP) | Catches outgoing emails                  |
| PhpMyAdmin | 8080                    | Database GUI                             |
| Redis      | 6379                    | Optional — only for `QUEUE_DRIVER=redis` |

The backend's integration tests and the e2e suite use a separate database on
port 3307:

```bash
docker compose -f backend/docker-compose.yml --profile test up -d
```

## Common Tasks

```bash
# Build everything (common first)
npm run build

# Run all tests (needs the test database, see Local Services)
npm run test --workspaces

# Lint and format checks across all workspaces
npm run lint --workspaces --if-present
npm run format:check --workspaces --if-present

# Format all workspaces
npm run format
```

## Production

See **[Self-hosting](./docs/self-hosting.md)** for the full guide: the Docker
image, required settings, the first administrator, reverse proxies, scaling,
backups and upgrades. Without Docker, build all workspaces and run the database
migrations, then start the server (it serves the API and the built frontend):

```bash
npm run build-and-migrate
npm run production
```

### Form editor license

The registration form editor is [SurveyJS Creator](https://surveyjs.io/survey-creator),
which requires a SurveyJS developer license; without a key it shows an alert
banner. Generate a key restricted to your domain
([how to remove the alert banner](https://surveyjs.io/remove-alert-banner)) and
set it as `SURVEYJS_LICENSE_KEY` on the backend. The frontend reads it from the
served page at runtime, so the build needs no configuration; the key is visible
to visitors, which a domain-restricted key makes harmless.

### Bot protection

Signup, forgot password, event registrations and the contact form can be
protected with [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/).
Create a widget for your domain and set `CAPTCHA_DRIVER=turnstile`,
`TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET` on the backend. The frontend reads
the driver and site key from the backend at runtime, so the build needs no
configuration. Visitors usually see nothing; a challenge appears next to the
submit button only when Cloudflare asks for one.

## License

Licensed under the [GNU Affero General Public License v3.0](./LICENSE)
(AGPL-3.0-only).
