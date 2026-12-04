import { z } from 'zod';
import type { ProgramPlannerSettings } from '@inscriva/common/settings';

export const ProgramSettingsValidation = z.object({
  dayStart: z.string(),
  dayEnd: z.string(),
  timeInterval: z.number(),
  showAllTranslations: z.boolean(),
  browseOutsideEventDates: z.boolean(),
  showBirthdays: z.boolean(),
}) satisfies z.ZodType<ProgramPlannerSettings>;
