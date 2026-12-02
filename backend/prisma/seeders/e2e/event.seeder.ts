import { EventFactory } from '../../factories';
import { E2E_ORGANIZATION_ID } from './organization.seeder.js';

// The factory fills unset fields with faker data, which changes on every
// reseed. Anything the event page renders — the contact email in particular —
// must be pinned here, or the visual baselines would drift on every run.
// So must the participant limit, or a low random one waitlists registrations.
const E2E_EVENT_PRICE = 15000;

export async function seedE2eEvents(): Promise<void> {
  await EventFactory.create({
    price: E2E_EVENT_PRICE,
    id: '01JHP0CXJFR4MQS8SF1HQJCY38',
    name: { default: 'Simple Event' },
    maxParticipants: 10,
    listed: true,
    organization: { connect: { id: E2E_ORGANIZATION_ID } },
    contactEmail: 'simple-event@example.com',
    form: {
      name: 'Simple test event',
      description: 'Event without special fields or translations',
      elements: [
        {
          name: 'first_name',
          type: 'text',
          required: true,
        },
        {
          name: 'last_name',
          type: 'text',
          required: true,
        },
      ],
    },
  });

  await EventFactory.create({
    price: E2E_EVENT_PRICE,
    id: '01JKEMXG5C62NBMA6V0QQDJ7JD',
    name: { default: 'Files Event' },
    maxParticipants: 10,
    listed: true,
    organization: { connect: { id: E2E_ORGANIZATION_ID } },
    contactEmail: 'files-event@example.com',
    registrationOpensAt: '2025-11-05T20:13:53.577Z',
    form: {
      name: 'Files test event',
      description: 'Event without special fields or translations',
      elements: [
        {
          name: 'first_name',
          type: 'text',
          required: true,
        },
        {
          name: 'files',
          type: 'file',
          required: true,
          allowMultiple: true,
        },
      ],
    },
  });

  // Registration window opens in the far future -> "upcoming" status.
  await EventFactory.create({
    price: E2E_EVENT_PRICE,
    id: '01JHP0CXJFR4MQS8SF1HQJCA10',
    name: { default: 'Upcoming Event' },
    // Shown on the status page, which has a visual baseline.
    startAt: '2027-07-01T09:00:00.000Z',
    endAt: '2027-07-14T17:00:00.000Z',
    location: { default: 'Lakeside Camp' },
    listed: true,
    organization: { connect: { id: E2E_ORGANIZATION_ID } },
    contactEmail: 'upcoming-event@example.com',
    registrationOpensAt: '2999-01-01T09:00:00.000Z',
    registrationClosesAt: null,
    form: { name: 'Upcoming event', elements: [] },
  });

  // Registration window already ended -> "closed" status.
  await EventFactory.create({
    price: E2E_EVENT_PRICE,
    id: '01JHP0CXJFR4MQS8SF1HQJCA20',
    name: { default: 'Closed Event' },
    // Shown on the status page, which has a visual baseline.
    startAt: '2027-07-01T09:00:00.000Z',
    endAt: '2027-07-14T17:00:00.000Z',
    location: { default: 'Lakeside Camp' },
    listed: true,
    organization: { connect: { id: E2E_ORGANIZATION_ID } },
    contactEmail: 'closed-event@example.com',
    registrationOpensAt: null,
    registrationClosesAt: '2020-06-01T09:00:00.000Z',
    form: { name: 'Closed event', elements: [] },
  });

  // Open, but refused for privacy reasons: the form asks for allergies, which
  // the organization's notice does not declare. Unlisted, so the listing
  // baselines don't change.
  await EventFactory.create({
    price: E2E_EVENT_PRICE,
    id: E2E_PRIVACY_BLOCKED_EVENT_ID,
    name: { default: 'Privacy Blocked Event' },
    startAt: '2027-07-01T09:00:00.000Z',
    endAt: '2027-07-14T17:00:00.000Z',
    location: { default: 'Lakeside Camp' },
    listed: false,
    organization: { connect: { id: E2E_ORGANIZATION_ID } },
    contactEmail: 'privacy-event@example.com',
    registrationOpensAt: '2020-06-01T09:00:00.000Z',
    registrationClosesAt: null,
    form: {
      name: 'Privacy blocked event',
      elements: [
        { name: 'first_name', type: 'text', required: true },
        { name: 'allergies', type: 'comment', privacyCategory: 'allergies' },
      ],
    },
  });

  // A consent whose wording links an event file: the browser and the server
  // must write the same link, or every submission is refused as changed.
  await EventFactory.create({
    price: E2E_EVENT_PRICE,
    id: E2E_CONSENT_FILE_EVENT_ID,
    name: { default: 'Consent File Event' },
    maxParticipants: 10,
    listed: false,
    organization: { connect: { id: E2E_ORGANIZATION_ID } },
    contactEmail: 'consent-file-event@example.com',
    form: {
      name: 'Consent file event',
      elements: [
        { name: 'first_name', type: 'text', required: true },
        {
          name: 'consent_rules',
          type: 'boolean',
          renderAs: 'checkbox',
          title: 'I accept the [event rules]({_file.rules}).',
          privacyConsent: true,
        },
      ],
    },
  });

  // Two groups, chosen before the form. Unlisted, so the listing baselines
  // don't change. The address is strict (the default), the nationality warns.
  await EventFactory.create({
    price: E2E_EVENT_PRICE,
    id: E2E_GROUP_EVENT_ID,
    name: { default: 'Group Event' },
    listed: false,
    organization: { connect: { id: E2E_ORGANIZATION_ID } },
    contactEmail: 'group-event@example.com',
    // Shown on the group choice, which has a visual baseline.
    startAt: '2027-07-01T09:00:00.000Z',
    endAt: '2027-07-14T17:00:00.000Z',
    location: { default: 'Lakeside Camp' },
    countries: ['de', 'fr'],
    maxParticipants: { de: 10, fr: 10 },
    registrationClosesAt: null,
    form: {
      name: 'Group test event',
      elements: [
        { name: 'first_name', type: 'text', isRequired: true },
        {
          name: 'address',
          type: 'address',
          eventDataType: 'address',
          isRequired: true,
        },
        { name: 'nationality', type: 'country', groupCountryMatch: 'warn' },
      ],
    },
  });

  // Closed and upcoming with a contact per group, labelled on the status page.
  // Germany and Austria share one, so it is listed once for both.
  await EventFactory.create({
    price: E2E_EVENT_PRICE,
    id: E2E_GROUP_CLOSED_EVENT_ID,
    name: { default: 'Closed Group Event' },
    // Shown on the status page, which has a visual baseline.
    startAt: '2027-07-01T09:00:00.000Z',
    endAt: '2027-07-14T17:00:00.000Z',
    location: { default: 'Lakeside Camp' },
    listed: false,
    organization: { connect: { id: E2E_ORGANIZATION_ID } },
    countries: ['de', 'at', 'fr'],
    contactEmail: {
      de: 'de-group@example.com',
      at: 'de-group@example.com',
      fr: 'fr-group@example.com',
    },
    maxParticipants: { de: 10, at: 10, fr: 10 },
    registrationOpensAt: null,
    registrationClosesAt: '2020-06-01T09:00:00.000Z',
    form: { name: 'Closed group event', elements: [] },
  });

  await EventFactory.create({
    price: E2E_EVENT_PRICE,
    id: E2E_GROUP_UPCOMING_EVENT_ID,
    name: { default: 'Upcoming Group Event' },
    // Shown on the status page, which has a visual baseline.
    startAt: '2027-07-01T09:00:00.000Z',
    endAt: '2027-07-14T17:00:00.000Z',
    location: { default: 'Lakeside Camp' },
    listed: false,
    organization: { connect: { id: E2E_ORGANIZATION_ID } },
    countries: ['de', 'fr'],
    contactEmail: {
      de: 'de-group@example.com',
      fr: 'fr-group@example.com',
    },
    maxParticipants: { de: 10, fr: 10 },
    registrationOpensAt: '2999-01-01T09:00:00.000Z',
    registrationClosesAt: null,
    form: { name: 'Upcoming group event', elements: [] },
  });

  // The French group is full, so a registration for it goes on the waiting
  // list. Fixed subjects, so the test can tell which message arrived.
  await EventFactory.create({
    price: E2E_EVENT_PRICE,
    id: E2E_WAITLIST_EVENT_ID,
    name: { default: 'Waitlist Event' },
    listed: false,
    organization: { connect: { id: E2E_ORGANIZATION_ID } },
    contactEmail: 'waitlist-event@example.com',
    countries: ['de', 'fr'],
    maxParticipants: { de: 10, fr: 0 },
    registrationClosesAt: null,
    form: {
      name: 'Waitlist test event',
      elements: [
        { name: 'first_name', type: 'text', isRequired: true },
        {
          name: 'email',
          type: 'text',
          inputType: 'email',
          eventDataType: 'email',
          isRequired: true,
        },
      ],
    },
    messageTemplates: {
      create: [
        {
          trigger: 'registration_waitlisted',
          group: 'fr',
          subject: 'Waiting list France',
          body: 'You are on the waiting list.',
        },
        {
          trigger: 'registration_confirmed',
          group: 'fr',
          subject: 'Confirmed France',
          body: 'You are registered.',
        },
      ],
    },
  });
}

export const E2E_GROUP_EVENT_ID = '01JHP0CXJFR4MQS8SF1HQJCG01';
const E2E_PRIVACY_BLOCKED_EVENT_ID = '01JHP0CXJFR4MQS8SF1HQJCP01';
const E2E_CONSENT_FILE_EVENT_ID = '01JHP0CXJFR4MQS8SF1HQJCF01';
const E2E_WAITLIST_EVENT_ID = '01JHP0CXJFR4MQS8SF1HQJCW01';
export const E2E_GROUP_CLOSED_EVENT_ID = '01JHP0CXJFR4MQS8SF1HQJCG20';
const E2E_GROUP_UPCOMING_EVENT_ID = '01JHP0CXJFR4MQS8SF1HQJCG10';
