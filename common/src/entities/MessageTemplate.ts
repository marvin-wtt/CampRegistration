import type { Identifiable } from './Identifiable.js';
import { ServiceFile } from './ServiceFile.js';

export interface MessageTemplateQuery {
  includeDefaults?: boolean | undefined;
}

export interface MessageTemplate extends Identifiable {
  trigger: string;
  group: string | null;
  subject: string;
  body: string;
  replyTo: string | null;
  priority: string;
  paused: boolean;
  attachments: ServiceFile[] | null;
  updatedAt: string | null;
  createdAt: string | null;
}

export interface MessageTemplateCreateData {
  trigger: string;
  group: string | null;
  subject: string;
  body: string;
  priority?: string | undefined;
  attachmentIds?: string[] | undefined;
}

export interface MessageTemplateUpdateData {
  subject?: string | undefined;
  body?: string | undefined;
  priority?: string | undefined | null;
  paused?: boolean | undefined;
  attachmentIds?: string[] | undefined | null;
}
