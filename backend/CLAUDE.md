# CLAUDE.md — backend/

Backend-specific conventions. The repo-wide overview, commands, and pitfalls live in the root `CLAUDE.md`.

## Module System

Each feature is an `AppModule`; all lifecycle hooks are optional and called during boot:

```ts
class ExampleModule implements AppModule {
  bindContainers(options: BindOptions): void {
    /* DI bindings */
  }
  configure(options: ModuleOptions): void {
    /* middleware */
  }
  registerRoutes(router: AppRouter): void {
    /* mount router under /api/v1 */
  }
  registerWebRoutes(router: AppRouter): void {
    /* browser-facing HTML, at the app root and ahead of the SPA shell */
  }

  registerPermissions(): ScopedPermissions {
    /* RBAC, keyed by scope: { event?, newsletter?, organization? } */
  }

  registerScopeResolvers(): ScopeResolvers {
    /* how a request becomes a permission set, for scopes this module owns */
  }
  registerJobs(scheduler: JobScheduler): void {
    /* recurring cron jobs */
  }
  ready(): Promise<void> | void {
    /* start consuming what other modules registered, e.g. a queue worker */
  }
  quiesce(): void {
    /* stop producing new work, before any shutdown() runs */
  }
  shutdown(): Promise<void> | void {
    /* cleanup on shutdown */
  }
}
```

Cross-cutting mechanisms (`src/core/`: database, i18n, queue, scheduler, mail,
realtime) implement `CoreModule` instead — the same lifecycle minus the
routing/permission hooks. `modules.ts` lists them separately: core modules boot
before every `AppModule` and shut down after them, so a feature can rely on
them throughout its own teardown.

## Dependency Injection (InversifyJS)

- Services must be decorated with `@injectable()`
- Inject via constructor: `@inject(TYPES.ServiceName)`
- All bindings are singletons
- Symbols defined in `src/container/types.ts`

## Request Flow

```
Request → Router → Controller → Service (business logic) → Prisma → Response
```

- Middleware lives with the core mechanism it serves — there is no `src/middlewares/`: request pipeline (model binding,
  validation, request extensions, errors, maintenance) in `#core/router/`, `auth`/`guest`/session/CSRF in
  `#core/auth/`, `guard()` beside the `GuardFn` combinators in `#core/guard`, limiters in
  `#core/rate-limit/limiters`, `multipart` in `#core/storage/`. A feature's own middleware stays in its module.
  `ApiError`, `controller()` (`bindController`) and `catchMiddlewareAsync` sit in `#core/router/` beside the error
  middleware. `#utils/` is only for generic helpers with no owning mechanism — a helper tied to one core or app
  module (cookies, Prisma JSON nulls, email preview text) lives in that module
- Use `Zod` for complex data shapes (JSON columns, form definitions)
- Extend `ModuleRouter` for all routers; use model binding for route params (`:eventId` → `Event` entity)
- In controllers, prefer the bound model's `.id` (e.g. `req.modelOrFail('event').id`) over the raw route param (`req.params.eventId`) for service calls and realtime emits — the binding already fetched and validated the entity, so there's no cost to using it, and it's the only option for guard-derived bindings that have no route param at all
- Throw `ApiError` from services; centralized error middleware handles the response
- Use RBAC permission guards — never write ad-hoc role comparisons

## Database

- **Prisma** with MySQL/MariaDB; schema in `backend/prisma/schema.prisma`
- Primary keys are **ULID strings** (26 chars), never integers
- Multilingual fields stored as **JSON columns**, always a locale record (`Translatable`): either
  `{ default }` alone (untranslated) or locale keys alone, never both and never empty — validate them with
  `translatable()` / `nullableTranslatable()` from `#core/validation/helper`. Per-group values (`organizer`,
  `price`, …) are `PerGroup`, which may be bare
- After changing `schema.prisma`, run `prisma migrate dev`. Never edit a migration that has already been applied;
  hand-written backfill SQL added with `--create-only` _before_
  the first apply is fine, and is sometimes the only option — **data migrations (`migration.ts`) run only after
  `prisma migrate deploy` has applied every schema migration**, so a column cannot be backfilled by one and made
  `NOT NULL` by another in the same release
- Migrations in `backend/prisma/migrations/`

## Authentication

- JWT bearer tokens; TOTP 2FA support
- System roles: `USER`, `ADMIN`
- Event-scoped roles: `DIRECTOR`, `COORDINATOR`, `TREASURER`, `COUNSELOR`, `VIEWER`
- Newsletter-scoped roles: `OWNER`, `EDITOR`, `VIEWER`
- Organization-scoped roles: `ADMIN`, `MEMBER` (a permission scope of its own, unrelated to the system role)

## Permission scopes

Permissions are scoped RBAC. All three scopes — `event`, `newsletter`,
`organization` — run through **one** generic mechanism, declared in
`common/src/permissions/scopes.ts`:

```ts
export interface PermissionScopes {
  event: { role: EventManagerRole; permission: EventScopedPermission };
  newsletter: { role: NewsletterManagerRole; permission: NewsletterPermission };
  organization: { role: OrganizationRole; permission: OrganizationPermission };
}
```

- **Declare**: a module returns its grants from `registerPermissions()`, keyed by scope. `boot.ts` merges them into the
  single `permissionRegistry`
  (`permissionRegistry.for('event').getPermissions(role)`). Registration is additive, so no one file holds the whole
  policy — `tests/unit/core/permission-registry.test.ts`
  snapshots the assembled result.
- **Guard**: `scoped(scope, permission)` (`#core/permission/permission.guard`) reads the bound model named by the scope's
  `ScopeResolver` and asks it for the user's permission set. `hasEventPermission(p)`, `newsletterManager(p)` and
  `organizationMember(p)` are one-line aliases of it. The owning module declares its resolver by returning it from
  `registerScopeResolvers()`; `boot.ts` registers each one and then calls `assertScopeResolversComplete()`, so a scope
  left unwired fails the boot instead of 500-ing on the first guarded request. Exactly one module owns a scope —
  registering a second resolver for it throws. Both the resolver and its alias live in the **subject** module's guard
  file, named after the scope's bound model (`event/event.guard.ts`, `newsletter/newsletter.guard.ts`,
  `organization/organization.guard.ts`) — not in the membership module whose service they call. Guards over a membership
  _record_ (`eventManagerSelf`, `eventManagerSubscriber`) stay with that record's module.
- **Resolve once per scope**: `EventManagerService.getManagerAuthorization`,
  `NewsletterManagerService.getManagerPermissions` and
  `OrganizationMemberService.getMemberPermissions` are the only places their scope's permissions are computed; the
  guard, the profile resource and (for events) the SSE subscriber all go through them. A bulk lookup over many
  records (`EventManagerService.usersWithManagerPermission`) resolves each record with the same helper
  (`recordPermissions`) instead of a role list of its own.
- **Type safety**: use `ScopePermission<'event'>` (or `EventScopedPermission`) for event-only APIs. `Permission` is the
  union of all three scopes — passing an organization string to a event API must be a compile error, not a silent
  `false`.
- **Adding a permission**: add the string to its union in
  `common/src/permissions/permissions.ts`, rebuild `common`, return it from the owning module's `registerPermissions()`,
  guard the route, and update the registry snapshot. The role-permission dialog needs no edit — it renders
  `GET /permissions`.
- **Never hardcode the matrix in the frontend.** `GET /permissions` serves
  `permissionRegistry.toMatrix()`; `usePermissionMatrix(scope)` consumes it.
- **Own records**: grant `'event.<resource>.edit:own'` to reach only records the user
  owns. Ownership is declared once per model, where its router binds it:
  `bindModel('<model>', handler, { ownedBy: ['createdByUserId'] })` — only fields
  holding a user id are accepted.
  - A record route opts in by naming the model:
    `hasEventPermission('event.<resource>.edit', { own: '<model>' })`. Without `own`,
    a `:own` grant never passes; a model that isn't bound or declares no owners throws.
  - A list takes `?view=all|own` (default `own`), like `GET /events?view=assigned`:
    `hasEventView(p)` lets `all` through only on the full grant, and the handler
    filters `own` with `ownedWhere(model, userId)`.
  - Resources expose `owned: ownedByRequester(model, data)`; the frontend's
    `canOn(p, record)` reads it.

State rules (`registrationOpen`, `eventOrganizationVerified`,
`eventManagerSelf`, `organizationMemberSelf`, `buildEventWhere`, `file.guard.ts`)
are deliberately **not** permissions — they stay plain `GuardFn`s composed with
`or`/`and`.

## Email

- MJML templates in `backend/src/views/emails/`
- Use `Mailable` pattern; register in the mailable registry
- Dev email preview: http://localhost:1080 (MailDev)

## Background Jobs & Queues

Two distinct systems, both wired through the module lifecycle:

**Async work queues** (`src/core/queue/`) — for deferred/retried unit-of-work jobs
(e.g. sending mail, processing file uploads).

- `Queue` is an abstract base with three interchangeable drivers selected by the
  `QUEUE_DRIVER` env var: `database` (default, backed by the Prisma `Job` model),
  `redis` (BullMQ), and `memory` (in-process, for tests).
- Inject `QueueManager` and call `queueManager.create<Payload, Result>('name', options)`
  in a service constructor, then `.process(handler)` to consume and `.add(name, payload, opts)`
  to enqueue. `QueueManager` keeps every queue as a singleton and closes them on shutdown.
- Queue options cover `maxAttempts`, `retryDelay`/`retryDelayType`, rate `limit`,
  stalled-job handling, and `repeat` (cron/interval). Job options: `delay`, `priority`.
- Admin queue inspection/retry lives in `src/app/queue/` (`/admin/queues` routes).

**Recurring scheduler** (`src/core/scheduler/JobScheduler.ts`) — for cron-style
recurring tasks (e.g. token cleanup, pruning old job records).

- Wraps `croner`. Modules register jobs in the `registerJobs(scheduler)` hook:
  `scheduler.schedule('job-name', '0 3 * * *', () => resolve(Service).method())`.
- Registration is idempotent (duplicate names ignored); the scheduler owns job
  lifecycle logging and is stopped deterministically on shutdown.
- Every instance schedules every job, but each tick runs on one: the first to
  insert its `scheduled_job_runs` row (`RunClaims` → `DatabaseRunClaims`). Patterns
  have minute resolution — a seconds field would break the tick key.

Both run their handlers inside a job context (`core/context/jobContext.ts`,
AsyncLocalStorage). The logger stamps it on every entry as `job`, including
entries from shared code the job calls. Don't repeat queue/job ids in log messages.

## Organizations

Events and newsletters are owned by an `Organization`, moderated by system administrators — full design in
`docs/organizations.md`. Roles are `ADMIN`/`MEMBER`, resolved through the
`organization` permission scope (see [Permission scopes](#permission-scopes)).

- `organizationId` is **required** on `POST /events` and `POST /newsletters`; there is no server-side default. The id
  arrives in the body and guards run before validation, so
  `organizationFromBody()` binds it as the `organization` model ahead of
  `guard(organizationMember(…))`.
- An unverified organization may build events and newsletters freely, publication settings included — reach is **gated at
  the outward-facing action**, never at write time. The gates are
  `buildEventWhere` (public listing), the event `show` route guard,
  `eventPubliclyVisible` (link previews — see below), `registrationOpen`
  combined with `eventOrganizationVerified` (registrations), and
  `newsletterOrganizationVerified` (sending newsletter messages, and adding or importing subscribers, since each is
  mailed a confirmation). Management UI reads
  `Event.organizationVerificationStatus` / `Newsletter.organizationVerificationStatus` to explain why a event isn't
  reaching anyone or why sending is disabled.
- Organization `ADMIN`s hold exactly `ORGANIZATION_EVENT_PERMISSIONS`
  (`event.view`, `event.edit`, `event.managers.view`) on every event their organization owns, merged in
  `EventManagerService.getManagerAuthorization()`, and exactly `ORGANIZATION_NEWSLETTER_PERMISSIONS`
  (`newsletter.view`, `newsletter.managers.view`) on every newsletter it owns, merged in
  `NewsletterManagerService.getManagerPermissions()`. **Never extend either constant to personal data** — registrations
  for events, subscribers for newsletters — nor to `newsletter.messages.*`; tests assert both sets' exact contents.
- Those implicit grants carry no manager record, so the owning entities never appear under
  `GET /events?view=assigned` or `GET /newsletters`. `GET /organizations/:id/events` and
  `GET /organizations/:id/newsletters` exist to make them reachable — add the matching listing whenever a new implicit
  grant is introduced, or the permission is unreachable outside a direct link.

## Realtime (SSE live updates)

Permission-filtered, invalidation-only SSE — full design in
`docs/live-updates-plan.md`. One stream per event
(`GET /events/:eventId/stream`); events carry `{resource, id, operation}` plus a
`requiredPermission` that the stream handler enforces per subscriber; clients
refetch via REST (single auth path). Echo suppression: the `X-Client-Id` header
is stored in the ambient request context (`core/context/requestContext.ts`,
AsyncLocalStorage) and stamped onto `event.origin` by `RealtimeService` itself.

Adding realtime to a module (no routing/stream changes needed):

1. `common/src/realtime/events.ts`: add the resource to `RealtimeResource` +
   `RESOURCE_VIEW_PERMISSION`; rebuild `common`.
2. Backend: inject `RealtimeService` into the **controller** and call
   `void realtimeService.emit(eventId, '<resource>', id, op)` after each write
   (`emitInvalidation(eventId, '<resource>')` for bulk operations) — fire-and-forget
   (`void`, not `await`): errors are swallowed internally, so awaiting would only
   add latency. Emits live exclusively in controllers — never inject
   `RealtimeService` into services. Source `eventId`/`id` from the bound model
   (`req.modelOrFail('event').id`, the service's returned entity) rather than
   the raw route param — see the model binding note above.
3. Frontend: call `useRealtimeCollection('<resource>', { data, invalidate, reload, fetchOne? })`
   (`src/composables/realtimeCollection.ts`) in the feature store or page —
   it handles refetch coalescing, ordering, and reconnect reloads.

Driver: `REALTIME_DRIVER` env (`redis`/`memory`); defaults to `redis` only when
`QUEUE_DRIVER=redis`. Multi-instance deploys on other queue drivers must set
`REALTIME_DRIVER=redis`.

## Link previews (Open Graph)

Crawlers never run the SPA, so `/` (`app/seo`), `/events/:eventId` (and the legacy
`/camps/:eventId`) are served with a `<head>` of their own. Three layers:

- **The template** — `frontend/index.html`'s head is a Handlebars template over
  `ShellContext` (`@inscriva/common/shell`); every tag the server owns (title,
  `application-name`, description, `og:*`, `twitter:card`, canonical, robots) is
  written there, once. To add a tag, add it to the template and, if it needs a
  value, a field to `ShellContext`. Two build details keep it a template:
  `htmlMinifyOptions.removeAttributeQuotes: false` (an unquoted `content={{x}}`
  would end at the value's first space), and `shellTemplatePlugin` in
  `quasar.config.ts`, which undoes Quasar's public-path prefix on templated
  `href`s and renders the template on the dev server.
- **`#core/seo/shell`** — `renderShell(context)` compiles the built shell (cached
  per path by mtime, through `compileTemplate` from `#core/mail/templating`) and
  renders it; `null` for no build or a broken template, whose callers then send
  the file as is. Every page is rendered — the `#routes/static` fallback with
  `defaultShellContext()` and each meta route with its page — so `APP_NAME`
  renames the web UI (the SPA reads `application-name` into `app_name`,
  `frontend/src/utils/appName.ts`) without rebuilding the frontend. The SPA's
  `express.static` runs with `index: false`, so `/` is never sent unrendered.
  Other deployment settings the SPA needs go in `PublicConfig`
  (`@inscriva/common/shell`): `renderShell` writes it as JSON into
  `<meta name="app-config">` on every page, `publicConfig()` reads it. Never
  `defineEnv` — the image is built once. Everything in it is public.
- **`#core/seo/metaRoute`** — `metaRoute(resolver)` owns the mechanism: resolve,
  render, set cache headers (`public, no-cache`: shareable, but the entry
  document must not outlive a deploy). A resolver returns `PageMeta` or `null`,
  and _every_ way of not producing a page — declined, no build, a template that
  does not render, a throw — continues to the next handler, which serves the
  default head. A preview is never wrong, only ever absent.
  `#core/seo/pageMeta`'s `pageShellContext` fits a page's text to a card
  (whitespace, length); `#core/seo/sitemap` is the sitemap.xml counterpart, and
  `app/seo` serves it and `robots.txt`.
- **the module** — `EventModule.registerWebRoutes()` declares the route beside its
  JSON routes; `buildEventPageMeta` turns the event into values. `#routes/web`
  collects every module's web routes and `#routes/static` mounts them ahead of the shell.

Paths are never written by hand: meta routes are declared with
`webRoutes[...]` (`@inscriva/common/routes`) and links to frontend pages
(`og:url`, emails, sitemap) built with `generateWebUrl(name, params, query?)`
from `#utils/url`. A backend link to a new page needs its frontend route name
added to `webRoutes`;
`frontend/src/router/webRoutes.vitest.spec.ts` checks the table against the router.

A resolver **must not depend on who is asking** — rendered pages are publicly
cacheable and shared between viewers.

**It publishes event data anonymously, so it must agree with
`GET /api/v1/events/:eventId`.** Visibility comes from `eventPubliclyVisible`,
the anonymous half of that route's `eventViewGuard` — narrow the anonymous rule
there and both narrow together; never inline a condition in the meta route. The
response must stay a pure function of the event (no permission branch, no
`guard()` wrapper, whose `admin` OR would make it viewer-dependent and unsafe to
cache), and its data must come from `EventResource`.
`tests/integration/app/event-meta.test.ts` asserts both properties.

## Bot protection (captcha)

`#core/captcha` holds the `CaptchaProvider` drivers (`CAPTCHA_DRIVER`;
Turnstile today), the injectable `CaptchaService` and the `captcha(action)`
middleware. Unset driver → the middleware is a no-op, so tests and dev need no
keys; integration tests turn it on by spying on `CaptchaService`. The frontend
reads driver and site key from `GET /captcha` at runtime, so only the backend
is configured. Protecting another anonymous endpoint takes:

1. the action added to `CaptchaAction` (`common/src/captcha`)
2. backend route: `captcha('<action>')` after the cheap guards
3. frontend service: `withCaptcha('<action>')` on the request
4. frontend page: `<captcha-widget action="<action>" />` near the submit button

A new driver needs a backend `CaptchaProvider` and a frontend challenge
component (`frontend/src/components/common/captcha/`) implementing
`CaptchaChallenge`, plus its variant in `CaptchaClientConfig`.

## Backend Path Alias

`#*` maps to `src/*` in backend TypeScript.
