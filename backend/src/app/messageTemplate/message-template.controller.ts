import type { Request, Response } from 'express';
import validator from './message-template.validation.js';
import { MessageTemplateService } from './message-template.service.js';
import httpStatus from 'http-status';
import ApiError from '#core/router/ApiError';
import { MessageTemplateResource } from '#app/messageTemplate/message-template.resource';
import { BaseController } from '#core/base/BaseController';
import { inject, injectable } from 'inversify';

@injectable()
export class MessageTemplateController extends BaseController {
  constructor(
    @inject(MessageTemplateService)
    private readonly messageTemplateService: MessageTemplateService,
  ) {
    super();
  }

  async show(req: Request, res: Response) {
    await req.validate(validator.show);
    const template = req.modelOrFail('messageTemplate');

    res.status(httpStatus.OK).resource(new MessageTemplateResource(template));
  }

  async index(req: Request, res: Response) {
    await req.validate(validator.index);
    const event = req.modelOrFail('event');

    const templates = await this.messageTemplateService.queryMessageTemplates(
      event.id,
    );

    res
      .status(httpStatus.OK)
      .resource(MessageTemplateResource.collection(templates));
  }

  async store(req: Request, res: Response) {
    const {
      body: { group, trigger, subject, body, priority, attachmentIds },
    } = await req.validate(validator.store);
    const event = req.modelOrFail('event');

    // Duplicate templates for the same trigger are not allowed
    const existing = await this.messageTemplateService.getMessageTemplateByName(
      event.id,
      trigger,
      group,
    );

    if (existing) {
      throw new ApiError(
        httpStatus.CONFLICT,
        'Message template already exists',
      );
    }

    const template = await this.messageTemplateService.createTemplate(
      event.id,
      { trigger, group, subject, body, priority, attachmentIds },
      req.sessionId,
    );

    res
      .status(httpStatus.CREATED)
      .resource(new MessageTemplateResource(template));
  }

  async update(req: Request, res: Response) {
    const {
      body: { subject, body, priority, paused, attachmentIds },
    } = await req.validate(validator.update);
    const messageTemplate = req.modelOrFail('messageTemplate');

    const template = await this.messageTemplateService.updateMessageTemplate(
      messageTemplate.id,
      messageTemplate.eventId,
      { subject, body, priority, paused, attachmentIds },
      req.sessionId,
    );

    res.status(httpStatus.OK).resource(new MessageTemplateResource(template));
  }

  async destroy(req: Request, res: Response) {
    await req.validate(validator.destroy);
    const messageTemplate = req.modelOrFail('messageTemplate');

    await this.messageTemplateService.deleteMessageTemplateById(
      messageTemplate.id,
      messageTemplate.eventId,
    );

    res.sendStatus(httpStatus.NO_CONTENT);
  }
}
