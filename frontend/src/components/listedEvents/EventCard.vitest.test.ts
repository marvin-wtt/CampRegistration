import { describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { ref } from 'vue';
import EventCard from '@/components/listedEvents/EventCard.vue';
import EventCover from '@/components/listedEvents/EventCover.vue';
import { installQuasarPlugin } from '@/../test/vitest/utils/quasar';
import type { Event } from '@camp-registration/common/entities';

vi.mock('vue-router', () => ({
  useLink: () => ({ href: ref('/events/1'), navigate: vi.fn() }),
}));

const locale = ref<string>('en');
const fallbackLocale = ref<string>('en');

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    locale,
    fallbackLocale,
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}:${Object.values(params).join(',')}` : key,
  }),
}));

installQuasarPlugin();

const createEvent = (overrides: Partial<Event> = {}): Event => ({
  id: '01J0000000000000000000000A',
  organizationId: '01J0000000000000000000000B',
  organizationName: 'Pfadfinder Deutschland e.V.',
  organizationVerificationStatus: 'VERIFIED',
  name: { default: 'Sommerlager' },
  confirmationMode: 'AUTOMATIC',
  listed: true,
  registrationOpensAt: null,
  registrationClosesAt: null,
  countries: ['de'],
  locales: ['de'],
  organizer: 'DPSG Stamm St. Georg',
  contactEmail: 'event@example.org',
  maxParticipants: 100,
  startAt: '2026-07-12T00:00:00Z',
  endAt: '2026-07-19T00:00:00Z',
  timezone: 'UTC',
  minAge: 8,
  maxAge: 14,
  price: 18000,
  currency: 'EUR',
  location: { default: 'Bad Segeberg' },
  freePlaces: null,
  freePlacesTotal: 100,
  registrationStatus: 'open',
  sensitiveDataPurgedAt: null,
  sensitiveDataClearedAt: null,
  registrationDataPurgedAt: null,
  logo: null,
  banner: null,
  archivedAt: null,
  ...overrides,
});

const mountCard = (event: Event) =>
  mount(EventCard, {
    props: { event },
    global: { stubs: { CountryIcon: true } },
  });

const ownerLine = (event: Event) => mountCard(event).find('.event-card__owner');

describe('EventCard', () => {
  it('names the owning organization when it differs from the organizer', () => {
    const line = ownerLine(createEvent());

    expect(line.exists()).toBe(true);
    expect(line.text()).toBe('via:Pfadfinder Deutschland e.V.');
  });

  it('omits the organization when it repeats the organizer', () => {
    const line = ownerLine(
      createEvent({ organizer: 'Pfadfinder Deutschland e.V.' }),
    );

    expect(line.exists()).toBe(false);
  });

  it('ignores case and whitespace differences', () => {
    const line = ownerLine(
      createEvent({ organizer: '  pfadfinder   deutschland E.V. ' }),
    );

    expect(line.exists()).toBe(false);
  });

  it("names every group's organizer, whatever the locale", () => {
    const event = createEvent({
      countries: ['de', 'fr'],
      organizer: {
        de: 'Pfadfinder Deutschland e.V.',
        fr: "Scouts d'Allemagne",
      },
    });

    locale.value = 'de';
    const card = mountCard(event);

    expect(card.find('.event-card__organizer').text()).toBe(
      "Pfadfinder Deutschland e.V. / Scouts d'Allemagne",
    );
    expect(card.find('.event-card__owner').exists()).toBe(true);

    locale.value = 'en';
  });

  it('omits the organization when every group shares it as organizer', () => {
    const line = ownerLine(
      createEvent({
        countries: ['de', 'fr'],
        organizer: {
          de: 'Pfadfinder Deutschland e.V.',
          fr: 'Pfadfinder Deutschland e.V.',
        },
      }),
    );

    expect(line.exists()).toBe(false);
  });

  // Logo and banner fallbacks are covered by EventCover's own tests.
  it('renders the cover with the event', () => {
    const cover = mountCard(createEvent()).findComponent(EventCover);

    expect(cover.exists()).toBe(true);
    expect(cover.props('event').id).toBe('01J0000000000000000000000A');
  });

  describe('price', () => {
    const price = (event: Event) => mountCard(event).find('.event-card__price');

    it('shows the one price', () => {
      expect(price(createEvent()).text()).toContain('180');
    });

    it('shows the lowest of differing group prices', () => {
      const label = price(
        createEvent({
          countries: ['de', 'pl'],
          price: { de: 18000, pl: 12000 },
        }),
      );

      expect(label.text()).toMatch(/^priceFrom:.*120/);
    });

    it('shows none when a group has no base price', () => {
      expect(
        price(
          createEvent({ countries: ['de', 'pl'], price: { de: 18000, pl: 0 } }),
        ).exists(),
      ).toBe(false);
      expect(price(createEvent({ price: 0 })).exists()).toBe(false);
    });
  });
});
