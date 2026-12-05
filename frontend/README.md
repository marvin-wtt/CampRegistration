# Inscriva Frontend

`@inscriva/web` — the Vue 3 / Quasar single-page application of the Inscriva
event registration platform. Visitors browse public events, register through the
event's form, and subscribe to newsletters; organizers and their teams manage
organizations, events, and newsletters; system administrators moderate the
platform.

## Technologies

- **Vue 3** + **TypeScript**
- **Quasar** (Vite app extension) — UI framework
- **Pinia** — state management
- **vue-i18n** — internationalization
- **vue-router** — routing
- **SurveyJS** — dynamic registration forms and form editor
- **Axios** — HTTP client
- **Tiptap** — rich text editing
- **ApexCharts** — charts and statistics
- **Vitest** — testing

## Prerequisites

- Node.js `>=24`
- A running [backend](../backend) instance for the API

## Setup

Install dependencies (preferably from the repository root so the workspace is
linked):

```bash
npm install
```

The [`common`](../common) workspace must be built before running the frontend:

```bash
npm run build --workspace common
```

## Configuration

The frontend has no environment of its own: deployment settings (`APP_NAME`,
`SURVEYJS_LICENSE_KEY`, …) are set on the backend, which writes them into the
served page at runtime (`<meta name="app-config">`, read by
`src/utils/publicConfig.ts`). The dev server reads them from `backend/.env`.

## Development

```bash
npm run dev          # Start the Quasar dev server
npm run lint         # Run ESLint
npm run format       # Format with Prettier
npm run build        # Build for production
```

### Testing

```bash
npm run test         # Run unit tests once (CI mode)
npm run test:unit    # Run unit tests in watch mode
npm run test:unit:ui # Run unit tests with the Vitest UI
```

## Features

### Public pages

A directory of listed events, each with its registration page, privacy notice,
and published program. International events let the registrant choose their
country group before the form starts.

### Custom registration form

The registration form is fully customizable based on the information needed for
each event. It is built and edited with [SurveyJS](https://surveyjs.io/).

### Dashboard

An overview of the event with key statistics, onboarding steps, and quick access
to management tools.

### Registrations

Browse, filter, and manage registrations with configurable tables driven by the
event's form fields, waiting lists, and printable table layouts. Changes made by
other team members appear live.

### Planning

- **Room planner** — assign registrations to rooms and beds.
- **Program planner** — a calendar for all activities, with weather
  alternatives and a public, printable program.
- **Chore planner** — rotating chore rosters with print layouts.
- **Tasks** — a shared to-do list for the team.

### Finances

Incomes, expenses, payments, and payouts with categories and printable payout
slips.

### Emails

Compose and send templated emails to registrants, and configure the automatic
messages sent on registration.

### Settings

Event details, form, files, message templates, privacy notice, data retention,
team access, and the audit log.

### Organizations and newsletters

Organization dashboards with members, events, newsletters, and the
organization's privacy notice; newsletters with subscriber management and
double opt-in.

### Administration

Moderation of users, organizations, events, and newsletters, legal pages, queue
monitoring, and time-limited administrator access.

## Dynamic Form Editor

The registration form can be tailored to each event with the SurveyJS form editor.
Instructions for the editor are available in the
[SurveyJS end-user guide](https://surveyjs.io/survey-creator/documentation/end-user-guide).

In addition to the default question types, several custom questions are tailored
for event registrations (address, country, date of birth, role). See the
[common package](../common#custom-questions) for details.

## MD3 Styling

The app is themed with **Material Design 3 Expressive** via the
[`@anoyomoose/q2-fresh-paint-md3e`](https://www.npmjs.com/package/@anoyomoose/q2-fresh-paint-md3e)
Quasar app extension. Style with `var(--md3-*)` design tokens (never hardcoded
colors), use the `.rounded-*` / `.elevation-*` utility classes, and prefer the
`<m-btn>` / `<m-toolbar>` MD3 components. See the
[project guidelines](./CLAUDE.md#md3-styling-material-design-3-expressive) for the
full token set and component usage.

## Internationalization

Supported locales: `en`, `de`, `fr`, `cs`, `pl`. Translations live in
`src/i18n/{locale}/`. Every user-facing string must be added to **all** locale
files.

## License

Licensed under the [GNU Affero General Public License v3.0](../LICENSE)
(AGPL-3.0-only).
