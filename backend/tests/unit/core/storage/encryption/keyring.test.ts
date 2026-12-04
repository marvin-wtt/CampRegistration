import { Readable } from 'stream';
import { describe, expect, it } from 'vitest';
import { parseStorageKeyring } from '#core/storage/encryption/keyring';
import {
  createDecryptStream,
  createEncryptStream,
} from '#core/storage/encryption/envelope';
import type { KeyringNode } from '@aws-crypto/client-node';

const KEY_A = Buffer.alloc(32, 1).toString('base64');
const KEY_B = Buffer.alloc(32, 2).toString('base64');
const PLAINTEXT = 'participant passport scan';

const collect = async (stream: Readable): Promise<Buffer> => {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(chunk as Buffer);
  }

  return Buffer.concat(chunks);
};

const encrypt = (keyring: KeyringNode): Promise<Buffer> =>
  collect(
    Readable.from([Buffer.from(PLAINTEXT)]).pipe(createEncryptStream(keyring)),
  );

const decrypt = async (
  keyring: KeyringNode,
  ciphertext: Buffer,
): Promise<string> =>
  (
    await collect(
      createDecryptStream(
        keyring,
        Readable.from([ciphertext]),
        Buffer.byteLength(PLAINTEXT),
      ),
    )
  ).toString('utf8');

describe('parseStorageKeyring', () => {
  it('round-trips a file', async () => {
    const keyring = parseStorageKeyring(`key-a:${KEY_A}`);

    expect(await decrypt(keyring.decrypt, await encrypt(keyring.encrypt))).toBe(
      PLAINTEXT,
    );
  });

  // The namespace and context sit in the message header in plain text, which
  // is what lets this check them without parsing the format.
  it('writes new files under the current namespace and context only', async () => {
    const ciphertext = (
      await encrypt(parseStorageKeyring(`key-a:${KEY_A}`).encrypt)
    ).toString('latin1');

    expect(ciphertext).toContain('inscriva/file-storage');
    expect(ciphertext).not.toContain('camp-registration');
  });

  it('wraps new files with the first key only', async () => {
    const ciphertext = await encrypt(
      parseStorageKeyring(`key-b:${KEY_B},key-a:${KEY_A}`).encrypt,
    );

    expect(ciphertext.toString('latin1')).toContain('key-b');
    expect(ciphertext.toString('latin1')).not.toContain('key-a');
    // …so the rotated-out key alone can no longer read it.
    await expect(
      decrypt(parseStorageKeyring(`key-a:${KEY_A}`).decrypt, ciphertext),
    ).rejects.toThrow();
  });

  it('keeps files written under a rotated-out key readable', async () => {
    const ciphertext = await encrypt(
      parseStorageKeyring(`key-a:${KEY_A}`).encrypt,
    );
    const rotated = parseStorageKeyring(`key-b:${KEY_B},key-a:${KEY_A}`);

    expect(await decrypt(rotated.decrypt, ciphertext)).toBe(PLAINTEXT);
  });

  it('cannot encrypt with the decrypt keyring', async () => {
    // It holds rotated-out keys and legacy namespaces; neither may ever wrap
    // a new file's data key.
    await expect(
      encrypt(parseStorageKeyring(`key-a:${KEY_A}`).decrypt),
    ).rejects.toThrow();
  });
});
