import type { Bed } from '#generated/prisma/client.js';
import type { Bed as BedData } from '@inscriva/common/entities';
import { JsonResource } from '#core/resource/JsonResource';

export class BedResource extends JsonResource<Bed, BedData> {
  transform(): BedData {
    return {
      id: this.data.id,
      registrationId: this.data.registrationId ?? null,
    };
  }
}
