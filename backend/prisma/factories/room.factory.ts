import { fakerDE as faker } from '@faker-js/faker';
import { Prisma } from '#generated/prisma/client.js';
import prisma from '../client.js';

export const RoomFactory = {
  build: (
    data: Partial<Prisma.RoomCreateInput> = {},
  ): Prisma.RoomCreateInput => {
    return {
      name: { default: faker.string.alpha() },
      event: {},
      ...data,
    };
  },

  create: async (data: Partial<Prisma.RoomCreateInput> = {}) => {
    return prisma.room.create({
      data: RoomFactory.build(data),
    });
  },
};
