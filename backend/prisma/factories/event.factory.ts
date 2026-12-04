import { faker } from '@faker-js/faker/locale/en';
import { Prisma } from '#generated/prisma/client.js';
import type { PerGroup } from '@camp-registration/common/entities';
import prisma from '../client.js';
import { MessageTemplateFactory } from './message-template.factory';
import { OrganizationFactory } from './organization.factory';
import { randomReferenceCode } from '#app/finance/finance.sequence';

export const EventFactory = {
  build: (
    data: Partial<Prisma.EventCreateInput> = {},
  ): Prisma.EventCreateInput => {
    const minAge = faker.number.int({ min: 1, max: 20 });
    const maxAge = faker.number.int({ min: minAge, max: 21 });

    const startAt = faker.date.future();
    const endAt = faker.date.future({
      refDate: startAt,
    });

    const createdAt = faker.date.past();
    const updatedAt = faker.date.between({
      from: createdAt,
      to: new Date(),
    });

    const maxParticipants = faker.number.int({ min: 1, max: 100 });

    const countries = data.countries ?? ['de'];
    // Minor units.
    const price = (data.price ??
      faker.number.int({ min: 0, max: 1000 }) * 100) as PerGroup<number>;
    return {
      // Give the event an owner unless the caller named one.
      organization: data.organization ?? {
        create: OrganizationFactory.build(),
      },
      listed: faker.datatype.boolean(),
      countries,
      name: { default: faker.lorem.word() },
      organizer: faker.company.name(),
      contactEmail: faker.internet.exampleEmail().toLowerCase(),
      maxParticipants,
      minAge,
      maxAge,
      startAt,
      endAt,
      price,
      location: { default: faker.location.city() },
      form: {},
      themes: {},
      createdAt,
      updatedAt,
      messageTemplates: data.messageTemplates ?? {
        createMany: {
          data: MessageTemplateFactory.buildDefaults(countries),
        },
      },
      registrationOpensAt: faker.date.past(),
      finance: { create: { referenceCode: randomReferenceCode() } },
      ...data,
    };
  },

  create: async (data: Partial<Prisma.EventCreateInput> = {}) => {
    return prisma.event.create({
      data: EventFactory.build(data),
    });
  },
};
