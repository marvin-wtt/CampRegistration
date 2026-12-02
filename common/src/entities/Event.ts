import type { FormJson } from './FormJson.js';
import { Identifiable } from './Identifiable.js';
import { ITheme } from 'survey-core';
import type { PerGroup } from './PerGroup.js';
import type { Translatable } from './Translatable.js';
import type { OrganizationVerificationStatus } from './Organization.js';

export const EVENT_PRESET_NAMES = ['camp', 'seminar', 'general'] as const;
export type EventPresetName = (typeof EVENT_PRESET_NAMES)[number];

/** The stages of an event's life, as the management UI derives them. */
export const EVENT_PHASES = [
  'setup',
  'registration',
  'preparation',
  'running',
  'wrapUp',
] as const;
export type EventPhase = (typeof EVENT_PHASES)[number];

export interface Event extends Identifiable {
  organizationId: string;
  organizationName: string;
  organizationVerificationStatus: OrganizationVerificationStatus;
  listed: boolean;
  registrationOpensAt: string | null;
  registrationClosesAt: string | null;
  confirmationMode: 'AUTOMATIC' | 'MANUAL';
  countries: string[];
  locales: string[];
  name: Translatable;
  organizer: PerGroup<string>;
  contactEmail: PerGroup<string>;
  maxParticipants: PerGroup<number>;
  /** Naive local datetime (`YYYY-MM-DDTHH:mm:ss`, no offset), local to `timezone` — never a UTC instant. */
  startAt: string;
  /** Naive local datetime (`YYYY-MM-DDTHH:mm:ss`, no offset), local to `timezone` — never a UTC instant. */
  endAt: string;
  /** IANA zone `startAt`/`endAt` are local to. */
  timezone: string;
  minAge: number;
  maxAge: number;
  location: Translatable | null;
  /** Minor units of `currency`: one for every group, or one per group. */
  price: PerGroup<number>;
  /** ISO 4217 code `price` and every payment amount of this event is in. */
  currency: string;
  freePlaces: PerGroup<number> | null;
  freePlacesTotal: number;
  registrationStatus: EventRegistrationStatus;
  /** When deleting the sensitive answers began, for good (docs/privacy.md, 8). */
  sensitiveDataPurgedAt: string | null;
  /** When every registration's sensitive answers were cleared. */
  sensitiveDataClearedAt: string | null;
  /** When all registration data was deleted for good; implies the above. */
  registrationDataPurgedAt: string | null;
  logo: string | null;
  banner: string | null;
  /** When a manager archived the event; it only moves it out of active lists. */
  archivedAt: string | null;
}

export interface EventDetails extends Event {
  form: FormJson;
  themes: Record<string, ITheme>;
}

// Fields the server derives or assigns — never accepted in a write payload.
type EventServerFields =
  | 'id'
  | 'organizationName'
  | 'organizationVerificationStatus'
  | 'locales'
  | 'freePlaces'
  | 'freePlacesTotal'
  | 'registrationStatus'
  | 'sensitiveDataPurgedAt'
  | 'sensitiveDataClearedAt'
  | 'registrationDataPurgedAt'
  | 'logo'
  | 'banner'
  | 'archivedAt';

// Fields redeclared below with different optionality — must not stay required via Omit<EventDetails, ...>.
type EventOverriddenFields =
  | 'form'
  | 'themes'
  | 'registrationOpensAt'
  | 'registrationClosesAt'
  | 'currency';

export type EventCreateData = Omit<
  EventDetails,
  EventServerFields | EventOverriddenFields
> & {
  form?: FormJson | undefined;
  themes?: Record<string, ITheme> | undefined;
  registrationOpensAt?: string | null | undefined;
  registrationClosesAt?: string | null | undefined;
  /** ISO 4217; defaults to EUR. */
  currency?: string | undefined;
  referenceEventId?: string | undefined;
  preset?: EventPresetName | undefined | null;
};

export type EventUpdateData = Omit<
  Partial<EventCreateData>,
  'organizationId' | 'countries'
> & {
  archived?: boolean | undefined;
};

export interface EventOrganizationUpdateData {
  organizationId: string;
}

export type EventRegistrationStatus = 'open' | 'upcoming' | 'closed';

export interface EventQuery {
  cursor?: string;
  limit?: number;
  sortBy?: string;
  sortType?: 'asc' | 'desc';

  name?: string;
  country?: string | string[];
  age?: number;
  startAt?: string;
  endAt?: string;

  listed?: boolean;
  status?: EventRegistrationStatus;
  organizationId?: string;

  view?: 'all' | 'assigned';
}
