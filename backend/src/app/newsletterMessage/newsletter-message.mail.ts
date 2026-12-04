import { MailBase } from '#core/mail/mail.base';
import type { JobOptions } from '#core/queue/Queue';
import type { MailAttachment, MailPriority } from '#core/mail/mail.types';
import { generateApiUrl, generateWebUrl } from '#utils/url';
import { resolve } from '#core/ioc/container';
import { FileService } from '#app/file/file.service';
import type { StorageFile } from '#core/storage/storage';
import type { NewsletterProps, LocalContext } from '#views/emails/types';
import { htmlToPreviewText } from '#core/mail/emailPreview';
import { renderEmailLinks } from '#core/mail/links';
import config from '#config/index';

export interface NewsletterMailPayload {
  to: string;
  name: string | null;
  subject: string;
  body: string;
  replyTo?: string;
  newsletterId: string;
  unsubscribeToken: string;
  attachments?: StorageFile[];
}

export class NewsletterMessageMail extends MailBase<NewsletterMailPayload> {
  static readonly type = 'newsletter:send';

  static jobOptions(): JobOptions {
    return { priority: 10 };
  }

  protected priority(): MailPriority {
    return 'low';
  }

  protected replyTo(): string | undefined {
    return this.payload.replyTo;
  }

  protected to() {
    const { to, name } = this.payload;

    if (name) {
      return { name, address: to };
    }

    return to;
  }

  protected subject(): string {
    return this.payload.subject;
  }

  private getUnsubscribeUrl(): string {
    return generateWebUrl('newsletter.unsubscribe', {
      token: this.payload.unsubscribeToken,
    });
  }

  private getOneClickUnsubscribeUrl(): string {
    return generateApiUrl(
      `newsletters/unsubscribe/${this.payload.unsubscribeToken}`,
    );
  }

  protected headers(): Record<string, string> {
    return {
      'List-Unsubscribe': `<${this.getOneClickUnsubscribeUrl()}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    };
  }

  protected getTranslationOptions() {
    return {
      namespace: 'newsletter',
      keyPrefix: 'email',
    };
  }

  protected attachments(): Promise<MailAttachment[]> {
    return resolve(FileService).getMailAttachments(
      this.payload.attachments ?? [],
    );
  }

  protected content() {
    const t = this.getT();
    const body = renderEmailLinks(this.payload.body, {
      buttonColor: config.primaryColor,
    });

    return {
      template: 'newsletter',
      context: {
        preview: htmlToPreviewText(body),
        body,
        reason: t('reason'),
        unsubscribeUrl: this.getUnsubscribeUrl(),
        unsubscribeLabel: t('unsubscribe'),
      } satisfies LocalContext<NewsletterProps>,
    };
  }
}
