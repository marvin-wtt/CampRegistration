# Organizations — Design & Conventions

**Events and newsletters are owned by an organization, and organizations are moderated by system administrators.** Anyone
may found one, but until it is verified its events stay private drafts that cannot accept registrations — so no
participant's personal data is ever collected on behalf of an entity nobody has vetted. Organization membership is an
ownership and accountability relationship, deliberately _not_ a grant of access to participant data.

## Why this design

- **Publication is gated, not creation.** An unverified organization can build an event end to end, publication settings
  included; the event just stays out of the public directory and refuses registrations until the organization is
  verified. Moderation never blocks preparation work, and the reviewer sees a real event rather than an empty shell.
- **Fixed permission set, not a registry lookup.** Organization roles map to event permissions through the constant
  `ORGANIZATION_EVENT_PERMISSIONS`, not through a role→permission registry. A registry invites incremental widening; a
  constant with a test asserting its exact contents does not. This is the one place the generic scope mechanism is
  deliberately bypassed — organization→event is a cross-scope derivation, and it is capped by hand.
- **Two roles, not three.** `ADMIN`/`MEMBER`. An `OWNER` tier would only have protected one admin from another: deleting
  an organization that owns events is already blocked by the `Restrict` foreign key, and the last-admin invariant already
  prevents lockout.
- **Restrict, never cascade.** `Event.organizationId` and `Newsletter.organizationId` use
  `onDelete: Restrict`. Deleting an organization must never silently take registrations with it; the endpoint returns
  `409` and the administrator moves or deletes the events and newsletters first.
- **The legacy organization is conditional.** The migration creates it only when the database already contains events or
  newsletters. Fresh installs get none, and no application code may assume it exists.
- **No server-side default organization.** `organizationId` is required on
  `POST /events` and `POST /newsletters`. A silent fallback would let a frontend bug quietly produce events owned by
  "Legacy" instead of failing loudly.

## Ownership model

```
Organization ──< OrganizationMember >── User
     │                    │
     │                    └── OrganizationInvitation (email, pre-registration)
     ├──< Event ──< EventManager >── User
     └──< Newsletter ──< NewsletterManager >── User
```

Event managers and newsletter managers are **independent of organization membership**. Being invited to run an event never
requires joining the organization that owns it, and the existing invite-by-email flow is unchanged.

`OrganizationInvitation` is a separate table from `event_manager_invitations` on purpose:
`resolveManagerInvitations` deletes by email alone, so a shared table would destroy the other scope's pending
invitations. Both are resolved side by side in
`AuthController.register`.

## Verification lifecycle

```
        (created)
            │
            ▼
          DRAFT
            │ first privacy notice published
            ▼
         PENDING ───────review───────▶ VERIFIED
            │                          ▲     │
            │                  reinstate     revoke
            │                          │     ▼
            └───review───────────────▶ REJECTED
                                        │
                                        └── resubmit ──▶ PENDING
```

A review is **not** restricted to `PENDING`. A verified organization can turn out to be fraudulent and must be revocable
after the fact, and a rejected one can be reinstated without waiting for it to resubmit. Any transition _into_
`REJECTED` unpublishes the organization's events, whichever state it came from. Reinstating deliberately does **not**
republish them — unpublishing was a safety action, and putting an event back in front of the public is the organization's
decision, not the reviewer's.

- Organizations are created as `DRAFT` with the full verification dataset — registered address, country and
  registration number. A review can't pass without a published privacy notice, and that notice can only be written once
  the organization exists, so **publishing the first notice submits it** (`PENDING`, `submittedAt` set). The queue
  therefore only holds organizations a reviewer can approve. `submittedAt` is null while it is a draft.
- Every way back into review goes through the same rule: with a published notice it lands in `PENDING`, without one in
  `DRAFT`. Resubmitting a rejected organization without a notice is refused (`422`).
- There is a single `name`, not a separate trading and legal name. Event organizations are almost always registered under
  the name they operate as, and two near-identical fields only invited confusion.
- Only system administrators decide (`PATCH /organizations/:id/verification`, bare
  `guard()`), and they can decide again at any time.
- **Editing the vetted identity sends a verified or rejected organization back for review** (`PENDING`, or `DRAFT`
  without a published notice). Only the fields in
  `ORGANIZATION_VERIFICATION_FIELDS` (name, country, address, registration number) trigger it — correcting a phone
  number or website must not pull a live event out of the public directory. The constant is exported from `common` so the
  client warns about exactly the fields the server acts on.
- Editing is **not** blocked while `DRAFT` or `PENDING`. The demotion already re-opens review, so a lock would only freeze an
  organization after its first edit.
- A demotion does **not** unpublish events. It is not a rejection: the registration guard and public listing already
  exclude unverified organizations, so the events reappear once it is verified again rather than every edit costing it
  its publication state.
- Rejection **unpublishes every event the organization owns, in the same transaction as the status change** — not for
  safety (visibility is already derived; see
  [Publication gating](#publication-gating)) but because it is the only thing that forces the organization to re-affirm
  publication if it is later reinstated.

### Notifications

| Event                                                                         | Recipients                                                   | Mailable                           |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------ | ---------------------------------- |
| Enters `PENDING` (first notice published, resubmitted, or demoted by an edit) | every system administrator                                   | `OrganizationReviewPendingMessage` |
| Verified                                                                      | the organization's `ADMIN` members                           | `OrganizationVerifiedMessage`      |
| Rejected or revoked                                                           | the organization's `ADMIN` members, with the reviewer's note | `OrganizationRejectedMessage`      |

All are enqueued, never awaited inline, so an unreachable mail server cannot fail the request that triggered it. Members
still holding an unaccepted invitation have no account and are skipped. The reviewer is not notified of their own
decision.

## Publication gating

An unverified organization is kept away from two distinct harms, and conflating them is what makes this area easy to get
wrong:

| Harm                                                       | Gated on                       | Enforced by                                              |
| ---------------------------------------------------------- | ------------------------------ | -------------------------------------------------------- |
| Participant data collected for an entity nobody has vetted | accepting a registration       | `registrationOpen` (`event.guard.ts`)                    |
| An unvetted entity advertising through the platform        | the event being visible at all | the organization filter in `buildEventWhere`, and `show` |

An event page with no registration button is still an advertisement — it carries a
`contactEmail` and the platform's implicit endorsement, and payment can be arranged off platform. So visibility is gated
on its own, not as a side effect of the registration rule.

- **Visibility is derived, not stored.** `buildEventWhere` restricts the public directory to `VERIFIED` organizations
  independently of the event's own `listed` flag, so an event hidden by its organization's status reappears when that
  status changes, with the flag untouched. `GET /events/:eventId` is otherwise unguarded — `listed: false` means
  _unlisted_, not secret, and preview links are shareable — but
  `or(eventOrganizationVerified, hasEventPermission('event.view'))` narrows an unverified organization's event to its event
  managers, the organization's administrators (who hold
  `event.view` by derivation) and system administrators.
- **`event.listed` belongs to the organization.** It answers "do we want this listed", never "are we allowed to list it".
  Nothing but a rejection may rewrite it.
- **There is no write-time publication gate**, deliberately. Setting `listed: true` or a registration window under an
  unverified organization succeeds; the event simply does not appear and does not accept registrations until the
  organization is verified. A `403`
  would have been a second, differently-shaped copy of a rule the read side already enforces, it would have withheld
  exactly the preparation work `PENDING` exists to allow, and it would have contradicted the two paths that deliberately
  leave `listed: true` on a hidden event — a demotion, and an administrator moving an event to an unverified organization.
  The consequence is intended: an event whose window is already open goes live the moment a moderator verifies the
  organization, with no further action by the organization.
- **Destructive unpublish is reserved for rejection.** Every other path that makes an event temporarily invisible — a
  demotion triggered by an identity edit, a transfer to an unverified organization — does it by derivation. Rejection is
  the one case where the organization must consciously re-publish afterwards, so it is the one case that rewrites
  `listed`.
- **Management surfaces must say so.** Derived invisibility means an event can be configured perfectly, report
  `registrationStatus: 'open'`, and still reach nobody. So `Event` carries
  `organizationName` and `organizationVerificationStatus`, and the event card and dashboard render "pending
  verification" / "not verified" instead of letting it look live. The full status rather than a boolean, because
  "awaiting review" and "rejected" need different wording and a different call to action. Carrying it leaks nothing: a
  event whose organization is unverified is only readable by the people listed above.

## Organization-derived event access

An organization `ADMIN` holds a fixed, minimal permission set on **every** event their organization owns, without any
`EventManager` record:

```ts
// common/src/permissions/permissions.ts
export const ORGANIZATION_EVENT_PERMISSIONS = [
  'event.view',
  'event.edit',
  'event.managers.view',
] as const satisfies readonly Permission[];
```

| Capability             | Granted                  | Rationale                                             |
| ---------------------- | ------------------------ | ----------------------------------------------------- |
| See the event exists   | ✅ `event.view`          | Ownership implies visibility                          |
| Close registration     | ✅ `event.edit`          | The organization is accountable for what it publishes |
| See who manages it     | ✅ `event.managers.view` | Accountability for delegated access                   |
| **See registrations**  | ❌                       | **Never.** Ownership is not a data-access grant       |
| Delete the event       | ❌                       | Requires an explicit event-manager role               |
| Add or remove managers | ❌                       | Requires an explicit event-manager role               |

`MEMBER` gets nothing implicit — they may create events under the organization and must be invited as event managers like
anyone else.

Note `event.edit` is broader than "close registration": it also authorizes editing the registration form and themes. This
is accepted; narrowing it would need a dedicated
`event.registration_window.edit` permission and a field-level split in
`event.validation.update`.

### Where it is enforced

`EventManagerService.getManagerAuthorization()` is the **only** place event permissions are resolved — the REST guard,
`eventManagerHasPermission`, and the realtime subscriber resolver all go through it, so they cannot drift. Two subtleties
it preserves:

- **An expired manager record does not mask organization access.** The record grants nothing once expired, but the
  organization-derived set still applies.
- **A live record's `expiresAt` is kept even when organization permissions also apply.**
  Clearing it would let the _wider_ manager set keep serving an open SSE stream past expiry. Instead the stream closes
  at expiry and the reconnect re-resolves the user down to the organization-only set.

## Realtime

Organizations are **not** a `RealtimeResource`. The SSE layer is event-scoped end to end and organization data changes
rarely.

That leaves one gap, closed explicitly: `shouldRefreshOn` only re-resolves a subscriber when a `manager` event names
their own record, so a demoted organization administrator would otherwise keep their snapshot for the life of the
connection. Authorizations that draw on organization membership therefore carry `revalidate: true`, and
`realtime.stream.ts` re-resolves them on each heartbeat. Worst-case staleness is one heartbeat (25 s) rather than
unbounded.

## Adding an organization-scoped permission

1. **common**: add the string to `OrganizationPermission` in
   `common/src/permissions/permissions.ts`; rebuild `common`.
2. **backend**: return it from the owning module's `registerPermissions()` hook under the
   `organization` key, and guard the route with `organizationMember('organization.…')`.
3. **backend**: update the registry snapshot in
   `tests/unit/core/permission-registry.test.ts` — the diff is the review prompt for "did this role's reach change on
   purpose?".
4. **frontend**: gate the UI on `profile.organizationAccess` via `useOrganizationPermissions()`.

Do **not** add event permissions to `ORGANIZATION_EVENT_PERMISSIONS` as part of this — that constant is a privacy boundary
and has a test asserting its exact contents.

## Migration

`20260813140000_add_organizations` is **hand-edited on purpose**, and is the one sanctioned exception to "never edit
migration SQL".

The data-migration runner (`prisma/data-migrations/runner.ts`) executes only after
`prisma migrate deploy` has applied _all_ pending schema migrations, so a co-located
`migration.ts` can never satisfy a `NOT NULL` constraint added in the same release. Each column is therefore added
nullable, backfilled, and only then tightened, all in
`migration.sql`.

The legacy organization (`00000000000000000000000000` — valid Crockford base32; `L`, `I`,
`O` and `U` are not) is created only when the database already has events or newsletters, and is deliberately
**member-less**: system administrators already bypass every guard, and adding the existing user base as members would
hand them organization-derived permissions over each other's events.

`db:reset` uses `prisma db push` and the integration suite truncates every table, so neither ever runs the migration —
organizations must also come from the factories and seeders, or the foreign keys have nothing to point at.

## Known gaps (accepted)

- **SSE staleness on organization role change** is bounded at one heartbeat, not instantaneous. The fix would be an
  organization-membership realtime event; not worth a second stream scope yet.
- **`profile.eventAccess` grows with organization size** — an organization with 200 events puts 200 entries in every
  profile response for each of its administrators. If that bites, send `organizationAccess` alone and derive event access
  client-side, at the cost of duplicating the merge rule.
- **`eventAccess` does not model event-manager expiry.** Pre-existing; the server-side guard remains authoritative.
- **The legacy organization is a permission vacuum by design** — it owns pre-existing events but has no members, so
  nobody gains organization-derived access to them. Administrators reassign events and newsletters to real organizations
  over time via `PATCH /events/:eventId/organization` and
  `PATCH /newsletters/:newsletterId/organization`.
