import type { Prisma } from '#generated/prisma/client.js';
import { BaseService } from '#core/base/BaseService';
import { inject, injectable } from 'inversify';
import { FileService } from '#app/file/file.service';
import { AuditService } from '#app/audit/audit.service';
import { messageTemplateAuditPolicy } from '#app/messageTemplate/message-template.audit';
import { sanitizeHtmlContent } from '#utils/sanitize';
import type { MessageTemplateWithFiles } from '#app/messageTemplate/message-template.resource';

@injectable()
export class MessageTemplateService extends BaseService {
  constructor(
    @inject(FileService) private readonly fileService: FileService,
    @inject(AuditService) private readonly audit: AuditService,
  ) {
    super();
  }

  async getMessageTemplateById(eventId: string, id: string) {
    return this.prisma.messageTemplate.findFirst({
      where: {
        id,
        eventId,
      },
      include: {
        attachments: true,
      },
    });
  }

  async getMessageTemplateWithEvent(id: string) {
    return this.prisma.messageTemplate.findFirst({
      where: {
        id,
      },
      include: {
        event: { select: { id: true } },
        attachments: true,
      },
    });
  }

  async queryMessageTemplates(
    eventId: string,
  ): Promise<MessageTemplateWithFiles[]> {
    return this.prisma.messageTemplate.findMany({
      where: { eventId },
      include: {
        attachments: true,
      },
    });
  }

  async getMessageTemplateByName(
    eventId: string,
    trigger: string,
    group?: string | null,
  ) {
    return this.prisma.messageTemplate.findFirst({
      where: {
        eventId,
        trigger,
        group,
      },
      include: {
        attachments: true,
      },
    });
  }

  async createTemplate(
    eventId: string,
    data: Omit<Prisma.MessageTemplateCreateInput, 'event'> & {
      attachmentIds?: string[] | undefined;
    },
    fileFieldId: string,
  ) {
    return this.transaction(async (tx) => {
      const template = await tx.messageTemplate.create({
        data: {
          trigger: data.trigger,
          group: data.group,
          subject: data.subject,
          body: sanitizeHtmlContent(data.body),
          priority: data.priority,
          replyTo: data.replyTo,
          eventId,
          attachments: data.attachmentIds
            ? this.fileService.getFileConnectInput(
                data.attachmentIds,
                fileFieldId,
              )
            : undefined,
        },
        include: {
          attachments: true,
        },
      });

      await this.audit.created(messageTemplateAuditPolicy, template);

      return template;
    });
  }

  async updateMessageTemplate(
    id: string,
    eventId: string,
    data: Prisma.MessageTemplateUpdateInput & {
      attachmentIds?: string[] | undefined;
      body?: string | undefined;
    },
    sessionId: string,
  ) {
    const fileIds = data.attachmentIds;

    return this.transaction(async (tx) => {
      const before = await tx.messageTemplate.findUniqueOrThrow({
        where: { id },
        include: { attachments: { select: { id: true } } },
      });

      // Left out, the attachments stay: pausing alone must not drop them.
      const attachments = fileIds
        ? await this.fileService.syncFilesForOwner(
            tx,
            'messageTemplateId',
            id,
            fileIds,
            sessionId,
          )
        : undefined;

      const after = await tx.messageTemplate.update({
        where: {
          id,
          eventId,
        },
        data: {
          subject: data.subject,
          body:
            data.body !== undefined
              ? sanitizeHtmlContent(data.body)
              : undefined,
          priority: data.priority,
          paused: data.paused,
          attachments,
        },
        include: {
          attachments: true,
        },
      });

      await this.audit.updated(messageTemplateAuditPolicy, before, after);

      return after;
    });
  }

  async deleteMessageTemplateById(id: string, eventId: string) {
    return this.transaction(async (tx) => {
      const deleted = await tx.messageTemplate.delete({
        where: {
          id,
          eventId,
        },
      });

      await this.audit.deleted(messageTemplateAuditPolicy, deleted);

      return deleted;
    });
  }
}
