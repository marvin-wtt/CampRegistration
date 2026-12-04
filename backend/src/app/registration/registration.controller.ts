import httpStatus from 'http-status';
import { RegistrationService } from './registration.service.js';
import {
  RegistrationResource,
  type RegistrationWithBed,
} from './registration.resource.js';
import validator from './registration.validation.js';
import { type Request, type Response } from 'express';
import { RegistrationNotifyMessage } from '#app/registration/messages/notify.mail';
import { RegistrationAcceptedMessage } from '#app/registration/messages/accepted.mail';
import { RegistrationConfirmedMessage } from '#app/registration/messages/confirmed.mail';
import { RegistrationDeletedMessage } from '#app/registration/messages/deleted.mail';
import { RegistrationSubmittedMessage } from '#app/registration/messages/submitted.mail';
import { RegistrationUpdatedMessage } from '#app/registration/messages/updated.mail';
import { RegistrationWaitlistedMessage } from '#app/registration/messages/waitlisted.mail';
import { changesForRegistration } from '#app/registration/registration.changes';
import { BaseController } from '#core/base/BaseController';
import { RealtimeService } from '#core/realtime/RealtimeService';
import ApiError from '#core/router/ApiError';
import { hasEventPermission } from '#app/event/event.guard';
import { inject } from 'inversify';
import { isDeepStrictEqual } from 'node:util';

export class RegistrationController extends BaseController {
  constructor(
    @inject(RegistrationService)
    private readonly registrationService: RegistrationService,
    @inject(RealtimeService)
    private readonly realtimeService: RealtimeService,
  ) {
    super();
  }

  show(req: Request, res: Response) {
    const registration = req.modelOrFail('registration');

    res.resource(new RegistrationResource(registration));
  }

  async index(req: Request, res: Response) {
    const event = req.modelOrFail('event');
    await req.validate(validator.index);

    const registrations: RegistrationWithBed[] =
      await this.registrationService.queryRegistrations(event.id);

    res.resource(RegistrationResource.collection(registrations));
  }

  async store(req: Request, res: Response) {
    const event = req.modelOrFail('event');
    const {
      body: { form, locale, group, displayedTotal, displayedConsents },
    } = await req.validate(validator.store(event, req.preferredLocale()));

    const registration = await this.registrationService.createRegistration(
      event,
      {
        form,
        locale,
        group,
        fileField: req.sessionId,
        displayed: { total: displayedTotal, consents: displayedConsents },
      },
    );

    // Notify participant
    if (registration.status === 'ACCEPTED') {
      await RegistrationConfirmedMessage.enqueueFor(event, registration);
    } else if (registration.status === 'WAITLISTED') {
      await RegistrationWaitlistedMessage.enqueueFor(event, registration);
    } else {
      await RegistrationSubmittedMessage.enqueueFor(event, registration);
    }

    // Notify contact email
    await RegistrationNotifyMessage.enqueue({ event, registration });

    void this.realtimeService.emit(
      event.id,
      'registration',
      registration.id,
      'created',
    );

    // The fees view lists every registration by its own resource.

    void this.realtimeService.emit(
      event.id,

      'registration_fee',

      registration.id,

      'created',
    );

    res
      .status(httpStatus.CREATED)
      .resource(new RegistrationResource(registration));
  }

  async update(req: Request, res: Response) {
    const event = req.modelOrFail('event');
    const {
      body: { data, customData, customFiles, status, group },
      query: { suppressMessage },
    } = await req.validate(validator.update(event));
    const previousRegistration = req.modelOrFail('registration');

    const updateData = {
      data,
      customData,
      customFiles,
      status,
      group,
    };

    const registration = await this.registrationService.updateRegistrationById(
      event,
      previousRegistration.id,
      updateData,
      req.sessionId,
    );

    if (!suppressMessage) {
      if (
        data !== undefined &&
        !isDeepStrictEqual(previousRegistration.data, registration.data)
      ) {
        await RegistrationUpdatedMessage.enqueueFor(event, registration, {
          changes: changesForRegistration(
            event,
            previousRegistration,
            registration,
          ),
        });
      }

      if (
        previousRegistration.status === 'PENDING' &&
        registration.status === 'ACCEPTED'
      ) {
        await RegistrationConfirmedMessage.enqueueFor(event, registration);
      }

      if (
        previousRegistration.status === 'WAITLISTED' &&
        registration.status === 'ACCEPTED'
      ) {
        await RegistrationAcceptedMessage.enqueueFor(event, registration);
      }
    }

    void this.realtimeService.emit(
      event.id,
      'registration',
      registration.id,
      'updated',
    );

    // The fees view lists every registration by its own resource.

    void this.realtimeService.emit(
      event.id,

      'registration_fee',

      registration.id,

      'updated',
    );

    res.resource(new RegistrationResource(registration));
  }

  async destroy(req: Request, res: Response) {
    const {
      query: { suppressMessage, reason, settlement },
    } = await req.validate(validator.destroy);
    const event = req.modelOrFail('event');
    const registration = req.modelOrFail('registration');

    // Keeping or writing off money is a refund decision.
    if (
      settlement &&
      !(await hasEventPermission('event.payments.refund')(req))
    ) {
      throw new ApiError(
        httpStatus.FORBIDDEN,
        'Settling payments needs the refund permission.',
      );
    }

    await this.registrationService.deleteRegistration(
      registration,
      reason,
      settlement,
    );

    if (!suppressMessage) {
      await RegistrationDeletedMessage.enqueueFor(event, registration);
    }

    void this.realtimeService.emit(
      event.id,
      'registration',
      registration.id,
      'deleted',
    );

    // The fees view lists every registration by its own resource.

    void this.realtimeService.emit(
      event.id,

      'registration_fee',

      registration.id,

      'deleted',
    );

    res.status(httpStatus.NO_CONTENT).send();
  }
}
