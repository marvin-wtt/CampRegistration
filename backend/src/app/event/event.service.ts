import { participantsOnly } from '#app/registration/registration.capacity';
import ApiError from '#core/router/ApiError';
import httpStatus from 'http-status';
import type { Event, File, Prisma } from '#generated/prisma/client.js';
import type { FinanceCategoryCreateManyData } from '#app/financeCategory/finance-category.service';
import { ulid } from '#utils/ulid';
import { dbNullable } from '#core/database/json';
import type { OptionalByKeys } from '#types/utils';
import { BaseService } from '#core/base/BaseService';
import { inject, injectable } from 'inversify';
import { FileService } from '#app/file/file.service.js';
import { AuditService } from '#app/audit/audit.service';
import { eventAuditPolicy } from '#app/event/event.audit';
import { freeReferenceCode } from '#app/finance/finance.sequence';
import {
  calculateFreePlaces,
  eventRegistrationStatus,
  type FreePlaces,
} from '#app/event/event.util';
import { isRetentionPurged } from '@camp-registration/common/privacy';
import {
  EVENT_LOGO_SLOT,
  EVENT_BANNER_SLOT,
} from '@camp-registration/common/form';

type TableTemplateCreateData = OptionalByKeys<
  Prisma.TableTemplateCreateManyEventInput,
  'id'
>[];
type MessageTemplateCreateData = (OptionalByKeys<
  Prisma.MessageTemplateCreateManyEventInput,
  'id'
> & { attachments?: File[] })[];
type FileCreateData = OptionalByKeys<Prisma.FileCreateManyEventInput, 'id'>[];
type EventSettingCreateData = OptionalByKeys<
  Prisma.EventSettingCreateManyEventInput,
  'id'
>[];

// The child records a new event starts with, cloned or from a preset.
interface EventSeed {
  tableTemplates?: TableTemplateCreateData;
  messageTemplates?: MessageTemplateCreateData;
  files?: FileCreateData;
  settings?: EventSettingCreateData;
  financeCategories?: FinanceCategoryCreateManyData;
  /** The reference's number prefixes; the counters always start fresh. */
  financePrefixes?: { payoutNumberPrefix: string; incomeNumberPrefix: string };
}

// The event's own fields, as plain values. Relations, generated columns and the
// query shape are the service's business — a caller never writes Prisma input.
// The purge timestamps sit with the timestamps rather than the payload: only
// the retention workflow writes them, never an author. A new event is never
// archived.
type EventCreateData = Omit<
  Event,
  | 'id'
  | 'createdAt'
  | 'updatedAt'
  | 'sensitiveDataPurgedAt'
  | 'sensitiveDataClearedAt'
  | 'registrationDataPurgedAt'
  | 'archivedAt'
>;
export interface EventCreateInput {
  event: EventCreateData;
  /** The creating user, who becomes the event's director. */
  userId: string;
  seed?: EventSeed;
}

// Ownership moves through `moveEventToOrganization`, never a field update.
export type EventUpdateData = Partial<
  Omit<EventCreateData, 'organizationId'>
> & {
  archived?: boolean | undefined;
};

type EventRegistrationStatusFilter = 'open' | 'upcoming' | 'closed';

// A 1-character query LIKE-matches a large share of events (scanned via a
// leading-wildcard, un-indexable raw query), turning `eventIdsMatchingName`
// into a near-full-table scan whose `id IN (...)` result set is nearly as
// large as the table itself. Below this length, skip the name filter
// entirely rather than pay that cost for a query that isn't selective yet.
const MIN_NAME_FILTER_LENGTH = 2;
// The form editor autosaves; edits closer together than this form one entry.
const AUDIT_COALESCE_MS = 5 * 60 * 1000;

interface EventQueryArgs {
  listed?: boolean | undefined;
  name?: string | undefined;
  age?: number | undefined;
  startAt?: Date | string | undefined;
  endAt?: Date | string | undefined;
  country?: string | string[] | undefined;
  status?: EventRegistrationStatusFilter | undefined;
  managerUserId?: string | undefined;
  organizationId?: string | undefined;
}

@injectable()
export class EventService extends BaseService {
  constructor(
    @inject(FileService) private readonly fileService: FileService,
    @inject(AuditService) private readonly audit: AuditService,
  ) {
    super();
  }

  /**
   * Locks the event row until the caller's transaction ends and reads it
   * afresh. Edits and data deletion take it first, so each sees the other's
   * write before deciding on the registration status. `NO KEY UPDATE` lets
   * registrations (whose foreign key takes `KEY SHARE`) insert meanwhile.
   */
  async lockForUpdate(id: string): Promise<Event> {
    await this.db
      .$queryRaw`SELECT id FROM events WHERE id = ${id} FOR NO KEY UPDATE`;

    return this.db.event.findUniqueOrThrow({ where: { id } });
  }

  async getEventById(id: string) {
    const event = await this.prisma.event.findFirst({
      where: { id },
      include: { ...this.eventResourceInclude() },
    });

    return event === null ? null : withMediaFlags(enrichFreePlaces(event));
  }

  /**
   * Live organization-verification check by id, for callers that must
   * re-query the database rather than trust a model bound earlier on a
   * long-lived request (e.g. a realtime subscriber's heartbeat refresh) —
   * unlike `eventOrganizationVerified`, which reads the cached
   * `req.modelOrFail('event')`.
   */
  async isOrganizationVerified(eventId: string): Promise<boolean> {
    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: { organization: { select: { verificationStatus: true } } },
    });

    return event?.organization.verificationStatus === 'VERIFIED';
  }

  /** The public directory's events that still accept, or will accept, registrations. */
  async getSitemapEvents() {
    const now = new Date();

    return this.prisma.event.findMany({
      where: {
        ...this.publicDirectoryWhere(),
        endAt: { gte: now },
        OR: [
          this.eventStatusWhere('open', now),
          this.eventStatusWhere('upcoming', now),
        ],
      },
      select: { id: true, updatedAt: true },
      orderBy: { startAt: 'asc' },
    });
  }

  async getEventsByUserId(userId: string) {
    const events = await this.prisma.event.findMany({
      where: {
        eventManager: {
          some: { userId },
        },
      },
      include: { ...this.eventResourceInclude() },
    });

    return events.map((event) => withMediaFlags(enrichFreePlaces(event)));
  }

  private eventResourceInclude() {
    return {
      registrations: {
        where: participantsOnly,
        select: { group: true },
      },
      organization: {
        select: { id: true, name: true, verificationStatus: true },
      },
      files: this.fileService.publicSlotFileInclude([
        EVENT_LOGO_SLOT,
        EVENT_BANNER_SLOT,
      ]),
    } satisfies Prisma.EventInclude;
  }

  /**
   * Build the registration-status filter as date conditions on the
   * registration window, mirroring `eventRegistrationStatus`. Without a window,
   * `startAt` (local digits) is compared as UTC — off by the event's offset
   * around its start, which is fine for a filter.
   */
  private eventStatusWhere(
    status: EventRegistrationStatusFilter,
    now: Date,
  ): Prisma.EventWhereInput {
    const noWindow = { registrationOpensAt: null, registrationClosesAt: null };

    switch (status) {
      case 'upcoming':
        return {
          OR: [
            { ...noWindow, startAt: { gt: now } },
            {
              registrationOpensAt: { gt: now },
              // Check for invariant where close is before open
              OR: [
                { registrationClosesAt: null },
                { registrationClosesAt: { gt: now } },
              ],
            },
          ],
        };
      case 'closed':
        return {
          OR: [
            { ...noWindow, startAt: { lte: now } },
            { registrationClosesAt: { lte: now } },
          ],
        };
      case 'open':
        return {
          AND: [
            {
              OR: [
                { registrationOpensAt: { not: null } },
                { registrationClosesAt: { not: null } },
              ],
            },
            {
              OR: [
                { registrationOpensAt: null },
                { registrationOpensAt: { lte: now } },
              ],
            },
            {
              OR: [
                { registrationClosesAt: null },
                { registrationClosesAt: { gt: now } },
              ],
            },
          ],
        };
    }
  }

  /**
   * Resolve event ids whose translated `name` JSON contains the query in any
   * locale. `null` means "don't filter by name".
   */
  private async eventIdsMatchingName(query?: string): Promise<string[] | null> {
    const name = query?.trim();
    if (!name || name.length < MIN_NAME_FILTER_LENGTH) {
      return null;
    }

    const escaped = name
      .replace(/\\/g, '\\\\')
      .replace(/%/g, '\\%')
      .replace(/_/g, '\\_');

    // A name is a plain JSON string or a locale map; jsonb_each_text rejects
    // scalars, and only CASE guarantees it is not reached for them.
    const pattern = `%${escaped}%`;
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM events
      WHERE CASE jsonb_typeof(name)
        WHEN 'object' THEN EXISTS (
          SELECT 1
          FROM jsonb_each_text(name) AS translation
          WHERE translation.value ILIKE ${pattern}
        )
        WHEN 'string' THEN name #>> '{}' ILIKE ${pattern}
        ELSE FALSE
      END
    `;

    return rows.map((row) => row.id);
  }

  /** Events the user currently manages, ignoring expired assignments. */
  private eventManagerWhere(
    userId: string | undefined,
    now: Date,
  ): Prisma.EventWhereInput | null {
    if (!userId) {
      return null;
    }

    return {
      eventManager: {
        some: {
          userId,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
      },
    };
  }

  private buildEventWhere(
    filter: EventQueryArgs,
    nameMatchIds: string[] | null,
  ): Prisma.EventWhereInput {
    const now = new Date();

    // One AND of independent clauses, so none can overwrite another's `OR`.
    // Prisma ignores `undefined` values, so unset filters need no guard.
    const clauses = [
      {
        organizationId: filter.organizationId,
        minAge: { lte: filter.age },
        maxAge: { gte: filter.age },
        startAt: { gte: filter.startAt },
        endAt: { lte: filter.endAt },
      },
      filter.listed ? this.publicDirectoryWhere() : { listed: filter.listed },
      filter.status ? this.eventStatusWhere(filter.status, now) : null,
      this.eventManagerWhere(filter.managerUserId, now),
      this.eventCountriesWhere(filter.country),
      nameMatchIds ? { id: { in: nameMatchIds } } : null,
    ];

    return { AND: clauses.filter((clause) => clause !== null) };
  }

  private publicDirectoryWhere(): Prisma.EventWhereInput {
    return {
      listed: true,
      // Only events run by a vetted organization, whatever their own flag.
      organization: { verificationStatus: 'VERIFIED' },
    };
  }

  /**
   * `countries` is a JSON array column, so each code needs its own
   * `array_contains`; several are OR-ed, matching a event that covers any of them.
   * Returns `null` when nothing was asked for, so the caller can skip the clause.
   */
  private eventCountriesWhere(
    country?: string | string[],
  ): Prisma.EventWhereInput | null {
    const codes = (Array.isArray(country) ? country : [country]).filter(
      (code): code is string => code !== undefined,
    );

    if (codes.length === 0) {
      return null;
    }

    return {
      OR: codes.map((code) => ({ countries: { array_contains: code } })),
    };
  }

  async queryEvents(
    filter: EventQueryArgs = {},
    options: {
      limit?: number;
      cursor?: string;
      sortBy?: string;
      sortType?: 'asc' | 'desc';
    } = {},
  ) {
    const limit = options.limit ?? 25;
    const sortBy = options.sortBy ?? 'startAt';
    const sortType = options.sortType ?? 'desc';

    const nameMatchIds = await this.eventIdsMatchingName(filter.name);
    const where = this.buildEventWhere(filter, nameMatchIds);

    // Over-fetch by one to detect whether a further page exists. The `id`
    // tiebreaker keeps the cursor stable when the sort column has duplicates.
    const items = await this.prisma.event.findMany({
      where,
      take: limit + 1,
      ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
      orderBy: [{ [sortBy]: sortType }, { id: sortType }],
      include: { ...this.eventResourceInclude() },
    });

    const hasMore = items.length > limit;
    const page = hasMore ? items.slice(0, limit) : items;
    const nextCursor = hasMore ? (page[page.length - 1]?.id ?? null) : null;
    // Only pay for the count on the first (uncursored) request.
    const total = options.cursor
      ? undefined
      : await this.prisma.event.count({ where });

    return {
      events: page.map((event) => withMediaFlags(enrichFreePlaces(event))),
      nextCursor,
      limit,
      total,
    };
  }

  async getOverviewCounts() {
    const now = new Date();
    const [total, open, upcoming, closed] = await this.prisma.$transaction([
      this.prisma.event.count(),
      this.prisma.event.count({ where: this.eventStatusWhere('open', now) }),
      this.prisma.event.count({
        where: this.eventStatusWhere('upcoming', now),
      }),
      this.prisma.event.count({ where: this.eventStatusWhere('closed', now) }),
    ]);

    return { total, open, upcoming, closed };
  }

  /** A reference event's number prefixes, for an event cloned from it. */
  async getFinancePrefixes(eventId: string) {
    const finance = await this.prisma.eventFinance.findUnique({
      where: { eventId },
      select: { payoutNumberPrefix: true, incomeNumberPrefix: true },
    });

    return finance ?? undefined;
  }

  async createEvent({ event: data, userId, seed = {} }: EventCreateInput) {
    const {
      tableTemplates = [],
      messageTemplates = [],
      files = [],
      settings = [],
      financeCategories = [],
      financePrefixes,
    } = seed;
    const fileIds = files.map((f) => f.id).filter((f) => f != null);
    const fileIdMap = new Map<string, string>();
    const form = this.replaceFormFileUrls(data.form, fileIds, fileIdMap);

    // Copy files from reference event with new id
    const fileData = files.map((file) => ({
      ...file,
      // Use id from file map if present
      id: file.id ? fileIdMap.get(file.id) : undefined,
      // Override event id
      eventId: undefined,
      createdAt: undefined,
    }));

    const messageTemplateData = messageTemplates.map((template) => ({
      ...template,
      attachments:
        template.attachments && template.attachments.length > 0
          ? this.fileService.getFileCreateManyInput(template.attachments)
          : undefined,
    }));

    const event = await this.transaction(async (tx) => {
      const created = await tx.event.create({
        data: {
          ...data,
          location: dbNullable(data.location),
          form,
          eventManager: {
            create: {
              userId,
              role: 'DIRECTOR',
            },
          },
          tableTemplates: {
            createMany: { data: this.stripIds(tableTemplates) },
          },
          messageTemplates: {
            createMany: { data: this.stripIds(messageTemplateData) },
          },
          files: { createMany: { data: fileData } },
          eventSettings: {
            createMany: { data: this.stripIds(settings) },
          },
          // Not stripped: the ids are new ones, generated up front so a
          // category can name its group's new id in this same insert.
          financeCategories: { createMany: { data: financeCategories } },
          finance: {
            create: {
              referenceCode: await freeReferenceCode(tx),
              ...financePrefixes,
            },
          },
        },
        include: { ...this.eventResourceInclude() },
      });

      await this.audit.created(eventAuditPolicy, created);

      return created;
    });

    return withMediaFlags({
      ...event,
      ...calculateFreePlaces(data.maxParticipants, []),
    });
  }

  /**
   * Removes the id and the event id of the relational data.
   * These fields are replaced by prisma during insertion.
   * @param data The create data
   */
  private stripIds<T extends object>(
    data: T[],
  ): (T & { id: undefined; eventId: undefined; createdAt: undefined })[] {
    return data.map((value) => ({
      ...value,
      // Override id and event id
      id: undefined,
      eventId: undefined,
      createdAt: undefined,
      updatedAt: undefined,
    }));
  }

  private replaceFormFileUrls(
    form: Record<string, unknown>,
    fileIds: readonly string[],
    fileIdMap: Map<string, string>,
  ): Record<string, unknown> {
    let formStr = JSON.stringify(form);

    for (const fileId of new Set(fileIds)) {
      if (!formStr.includes(fileId)) {
        continue;
      }

      const replacementId = fileIdMap.get(fileId) ?? ulid();

      fileIdMap.set(fileId, replacementId);
      formStr = formStr.replaceAll(fileId, replacementId);
    }

    return JSON.parse(formStr) as Record<string, unknown>;
  }

  async moveEventToOrganization(eventId: string, organizationId: string) {
    return this.transaction(async (tx) => {
      const before = await tx.event.findUniqueOrThrow({
        where: { id: eventId },
      });

      const updatedEvent = await tx.event.update({
        where: { id: eventId },
        data: {
          organization: { connect: { id: organizationId } },
        },
        include: { ...this.eventResourceInclude() },
      });

      await this.audit.updated(eventAuditPolicy, before, updatedEvent);

      return withMediaFlags(enrichFreePlaces(updatedEvent));
    });
  }

  async updateEvent(event: Event, data: EventUpdateData) {
    return this.transaction(async (tx) => {
      const before = await this.lockForUpdate(event.id);

      assertRegistrationStaysClosed(before, data);

      const { archived, ...fields } = data;
      // Re-archiving keeps the original timestamp.
      const archivedAt =
        archived === undefined
          ? undefined
          : archived
            ? (before.archivedAt ?? new Date())
            : null;

      const updatedEvent = await tx.event.update({
        where: { id: event.id },
        data: {
          ...fields,
          location: dbNullable(fields.location),
          archivedAt,
        },
        include: { ...this.eventResourceInclude() },
      });

      await this.audit.updated(eventAuditPolicy, before, updatedEvent, {
        coalesceWithinMs: AUDIT_COALESCE_MS,
      });

      return withMediaFlags(enrichFreePlaces(updatedEvent));
    });
  }

  async deleteEventById(id: string) {
    await this.transaction(async (tx) => {
      // The FK nulls `eventId` on the event's audit rows; retention purges them later.
      await tx.event.delete({ where: { id } });

      await this.audit.record({
        action: 'deleted',
        entityType: eventAuditPolicy.entityType,
        entityId: id,
      });
    });
  }
}

// Generic so whatever relations the caller included (the owning organization,
// in particular) survive into the returned type.
const enrichFreePlaces = <
  T extends Event & { registrations: { group: string | null }[] },
>(
  event: T,
): T & FreePlaces => ({
  ...event,
  ...calculateFreePlaces(event.maxParticipants, event.registrations),
});

// `files` (from `publicSlotFileInclude`) only ever tells us which of the
// reserved slots have a ready, public file — collapse it to booleans here,
// right where the query's intent is known, instead of forwarding the array
// for every caller to reinterpret.
const withMediaFlags = <
  T extends { files: { id: string; field: string | null }[] },
>(
  event: T,
): Omit<T, 'files'> & { hasLogo: boolean; hasBanner: boolean } => {
  const { files, ...rest } = event;

  return {
    ...rest,
    hasLogo: files.some((file) => file.field === EVENT_LOGO_SLOT),
    hasBanner: files.some((file) => file.field === EVENT_BANNER_SLOT),
  };
};

/**
 * After registration data was deleted the event never takes registrations
 * again (docs/privacy.md, 8), so no edit — of the window or, without one, of
 * the start — may reopen it. Closing it further stays allowed.
 */
function assertRegistrationStaysClosed(
  before: Event,
  data: EventUpdateData,
): void {
  if (!isRetentionPurged(before)) {
    return;
  }

  // The controller passes every field, so an absent one arrives as undefined
  // at runtime, whatever the type says; spread as is, it would erase the
  // stored value and misjudge the status.
  const changes = Object.fromEntries(
    Object.entries(data as Record<string, unknown>).filter(
      ([, value]) => value !== undefined,
    ),
  );
  if (eventRegistrationStatus({ ...before, ...changes }) !== 'closed') {
    throw new ApiError(
      httpStatus.CONFLICT,
      'Registration data of this event was deleted; its registration stays closed.',
    );
  }
}
