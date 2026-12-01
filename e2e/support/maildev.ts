import { expect } from '@playwright/test';

interface MaildevAddress {
  address: string;
  name: string;
}

export interface MaildevMessage {
  id: string;
  subject: string;
  html: string;
  text: string;
  to: MaildevAddress[];
}

const protocol = process.env.MAILDEV_PROTOCOL ?? 'http';
const host = process.env.MAILDEV_HOST ?? 'localhost';
const apiPort = process.env.MAILDEV_API_PORT ?? '1081';
const baseUrl = `${protocol}://${host}:${apiPort}`;

async function request<T>(method: string, path: string): Promise<T> {
  // Node's fetch (undici) pools keep-alive sockets. MailDev closes idle
  // connections on its side, so a reused socket can race into `ECONNRESET`
  // ("TypeError: fetch failed"). These calls are cheap and idempotent, so
  // retry transient connection failures before giving up. The window (~10s)
  // also covers MailDev restarting after a crash: it is unreachable, even by
  // name (ENOTFOUND), until it is back.
  const maxAttempts = 10;
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        // Avoid socket reuse, which is the source of the ECONNRESET races.
        headers: { connection: 'close' },
      });

      if (!res.ok) {
        throw new Error(
          `Maildev request failed: ${method} ${path} (${res.status})`,
        );
      }

      return res.json() as Promise<T>;
    } catch (err) {
      const isConnReset =
        err instanceof TypeError && err.message === 'fetch failed';
      if (!isConnReset || attempt >= maxAttempts) {
        throw err;
      }
      await new Promise((resolve) =>
        setTimeout(resolve, Math.min(200 * attempt, 1500)),
      );
    }
  }
}

export function getAllMessages(): Promise<MaildevMessage[]> {
  return request<MaildevMessage[]>('GET', '/email');
}

async function getMessageBySentTo(
  address: string,
): Promise<MaildevMessage | null> {
  const messages = await getAllMessages();

  for (const message of [...messages].reverse()) {
    if (message.to.some((to) => to.address === address)) {
      return message;
    }
  }

  return null;
}

export async function waitForMessageBySentTo(
  address: string,
  options?: { timeout?: number },
): Promise<MaildevMessage> {
  // Emails are queued, so they arrive in MailDev asynchronously after the
  // triggering request returns. Poll until the message shows up instead of
  // reading the mailbox once (which races the queue).
  let message: MaildevMessage | null = null;

  await expect
    .poll(
      async () => {
        message = await getMessageBySentTo(address);
        return message !== null;
      },
      {
        timeout: options?.timeout ?? 10_000,
        message: `Timed out waiting for email to ${address}`,
      },
    )
    .toBe(true);

  return message!;
}

export async function deleteAllMessages(): Promise<void> {
  await request<void>('DELETE', '/email/all');
}
