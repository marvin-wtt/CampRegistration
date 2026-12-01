import { afterEach, describe, expect, it, vi } from 'vitest';
import { openPrintIframe } from './printIframe';

vi.mock('quasar', () => ({ Platform: { is: { mobile: true } } }));

describe('print payload handoff', () => {
  const page = { postMessage: vi.fn() };
  const payload = { label: 'P1', signature: null, signedAt: null };

  function send(
    type: string,
    source: unknown = page,
    origin = window.location.origin,
  ) {
    window.dispatchEvent(
      new MessageEvent('message', {
        source: source as Window,
        origin,
        data: { type: `PRINT_PAYOUT:${type}` },
      }),
    );
  }

  afterEach(() => {
    send('AFTERPRINT');
    vi.restoreAllMocks();
    page.postMessage.mockClear();
  });

  it('resends an unsigned slip until receipt is acknowledged', () => {
    vi.spyOn(window, 'open').mockReturnValue(page as unknown as Window);
    openPrintIframe('/print/payout-slip', {
      messagePrefix: 'PRINT_PAYOUT',
      payload,
    });
    send('REQUEST');
    send('REQUEST');
    expect(page.postMessage).toHaveBeenCalledTimes(2);
    expect(page.postMessage).toHaveBeenLastCalledWith(
      {
        type: 'PRINT_PAYOUT:PAYLOAD',
        payload: JSON.stringify(payload),
      },
      window.location.origin,
    );
    send('LOADED');
    send('REQUEST');
    expect(page.postMessage).toHaveBeenCalledTimes(2);
  });

  it('ignores requests and acknowledgements from other windows or origins', () => {
    vi.spyOn(window, 'open').mockReturnValue(page as unknown as Window);
    openPrintIframe('/print/payout-slip', {
      messagePrefix: 'PRINT_PAYOUT',
      payload,
    });
    send('REQUEST', {});
    send('REQUEST', page, 'https://other.example');
    send('LOADED', {});
    expect(page.postMessage).not.toHaveBeenCalled();
    send('REQUEST');
    expect(page.postMessage).toHaveBeenCalledOnce();
  });
});
