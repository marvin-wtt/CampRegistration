import { JsonResource } from '#core/resource/JsonResource';
import type { MessageTemplate, File } from '#generated/prisma/client.js';
import type { MessageTemplate as MessageTemplateData } from '@camp-registration/common/entities';
import { FileResource } from '#app/file/file.resource';

export interface MessageTemplateWithFiles extends MessageTemplate {
  attachments: File[];
}

export class MessageTemplateResource extends JsonResource<
  MessageTemplateWithFiles,
  MessageTemplateData
> {
  transform(): MessageTemplateData {
    return {
      id: this.data.id,
      group: this.data.group ?? null,
      trigger: this.data.trigger,
      subject: this.data.subject,
      body: this.data.body,
      priority: this.data.priority,
      paused: this.data.paused,
      replyTo: this.data.replyTo ?? null,
      attachments: FileResource.collection(this.data.attachments).transform(),
      updatedAt: this.data.updatedAt?.toISOString() ?? null,
      createdAt: this.data.createdAt.toISOString(),
    };
  }
}
