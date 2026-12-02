import { z, type ZodType } from 'zod';
import { translatable, DateSchema, TimeSchema } from '#core/validation/helper';
import type {
  ProgramItemCreateData,
  ProgramItemUpdateData,
} from '@camp-registration/common/entities';

const planSchema = z.enum(['a', 'b', 'both']);
const colorSchema = z.string().regex(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/);

const show = z.object({
  params: z.object({
    eventId: z.ulid(),
    programItemId: z.ulid(),
  }),
});

const index = z.object({
  params: z.object({
    eventId: z.ulid(),
  }),
});

const store = z.object({
  params: z.object({
    eventId: z.ulid(),
  }),
  body: z.object({
    title: translatable(z.string()),
    details: translatable(z.string()).optional().nullable(),
    location: translatable(z.string()).optional().nullable(),
    date: DateSchema.optional().nullable(),
    time: TimeSchema.optional().nullable(),
    duration: z.number().min(1).optional().nullable(),
    color: colorSchema.optional().nullable(),
    plan: planSchema.optional(),
  }) satisfies ZodType<ProgramItemCreateData>,
});

const update = z.object({
  params: z.object({
    eventId: z.ulid(),
    programItemId: z.ulid(),
  }),
  body: z
    .object({
      title: translatable(z.string()),
      details: translatable(z.string()).nullable(),
      location: translatable(z.string()).nullable(),
      date: DateSchema.nullable(),
      time: TimeSchema.nullable(),
      duration: z.number().min(1).nullable(),
      color: colorSchema.nullable(),
      plan: planSchema,
    })
    .partial() satisfies ZodType<ProgramItemUpdateData>,
});

const destroy = z.object({
  params: z.object({
    eventId: z.ulid(),
    programItemId: z.ulid(),
  }),
});

export default {
  show,
  index,
  store,
  update,
  destroy,
};
