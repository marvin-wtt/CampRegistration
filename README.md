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

2. **Configure environments:**

   ```bash
   cp ./backend/.env.dev ./backend/.env
   cp ./frontend/.env.example ./frontend/.env
   ```

   Adjust the values to match your environment. See each package's README for the
   available options.

3. **Build all workspaces:**

   ```bash
   npm run build
   ```

4. **Set up the database** (after starting the local services below):

   ```bash
   npm run db:migrate --workspace backend
   npm run db:seed --workspace backend
   ```

## Local Services

A Docker Compose file provisions the services the backend depends on (MariaDB,
MailDev, PhpMyAdmin, and Redis):

```bash
docker-compose -f backend/docker-compose.yml --profile dev up -d
```

| Service    | Port                    | Notes                                    |
| ---------- | ----------------------- | ---------------------------------------- |
| MariaDB    | 3306                    | Dev database                             |
| MailDev    | 1080 (web), 1025 (SMTP) | Catches outgoing emails                  |
| PhpMyAdmin | 8080                    | Database GUI                             |
| Redis      | 6379                    | Optional — only for `QUEUE_DRIVER=redis` |

Integration tests use a separate database on port 3307 (`--profile test`).

## Development

Run the backend and frontend dev servers (in separate terminals):

```bash
npm run dev --workspace backend
npm run dev --workspace frontend
```

## Common Tasks

```bash
# Build everything (common first)
npm run build

# Run all tests
npm run test --workspaces

# Lint and format checks across all workspaces
npm run lint --workspaces --if-present
npm run format:check --workspaces --if-present

# Format all workspaces
npm run format
```

## Production

Build all workspaces and run the database migrations, then start the server
(serves the API and the built frontend):

```bash
npm run build-and-migrate
npm run production
```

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
