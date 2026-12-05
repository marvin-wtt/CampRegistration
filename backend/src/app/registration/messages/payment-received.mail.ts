import { RegistrationEventMessage } from './event.mail.js';

export class PaymentReceivedMessage extends RegistrationEventMessage {
  static readonly trigger = 'payment_received';
  static readonly type = 'registration:template:payment_received';
}
