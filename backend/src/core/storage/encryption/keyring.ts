import {
  MultiKeyringNode,
  RawAesKeyringNode,
  RawAesWrappingSuiteIdentifier,
  type KeyringNode,
} from '@aws-crypto/client-node';

const KEY_LENGTH = 32;
const MAX_KEY_ID_LENGTH = 255;

/**
 * The namespace new files' data keys are wrapped under. It is stored beside
 * each wrapped data key, and a raw keyring only unwraps keys whose namespace
 * matches its own — so it is a matching label, not key material.
 *
 * Changing it is safe only by moving the old value into
 * `LEGACY_KEY_NAMESPACES` in the same change, never by replacing it outright:
 * files written under the old one would otherwise stop decrypting.
 */
const KEY_NAMESPACE = 'inscriva/file-storage';

/**
 * Namespaces earlier versions wrapped data keys under. Decrypt-only: every
 * configured key is also tried under each of these, so files written before a
 * rename keep decrypting. Remove one only once no file written under it
 * remains (re-encrypted, or purged by retention) — the frozen production
 * fixture in `backward-compat.test.ts` was written under the first.
 */
const LEGACY_KEY_NAMESPACES = ['camp-registration/file-storage'] as const;

/**
 * Encrypt and decrypt are separate keyrings on purpose: a multi-keyring
 * wraps the data key with *every* member on encrypt, so using one keyring
 * for both would let a rotated-out (possibly compromised) key decrypt
 * newly written files.
 */
export interface StorageKeyring {
  /** The first configured key only — wraps the data key of new files. */
  encrypt: KeyringNode;
  /**
   * All configured keys, each under the current and every legacy namespace —
   * old keys stay readable after rotation, old files after a rename.
   */
  decrypt: KeyringNode;
}

const rawKeyring = (
  keyName: string,
  key: Buffer,
  keyNamespace: string,
): KeyringNode =>
  new RawAesKeyringNode({
    keyName,
    keyNamespace,
    // The ESDK rejects views into Node's shared buffer pool; copy the key
    // into a buffer that owns its whole allocation.
    unencryptedMasterKey: new Uint8Array(key),
    wrappingSuite:
      RawAesWrappingSuiteIdentifier.AES256_GCM_IV12_TAG16_NO_PADDING,
  });

/**
 * Builds the ESDK keyrings holding the master keys that wrap per-file data
 * keys, from a `keyId:base64Key[,keyId:base64Key...]` spec (see
 * `STORAGE_ENCRYPTION_KEYS`). The first key encrypts new files; the
 * remaining keys can only decrypt files written while they were first.
 * Keys must decode to exactly 32 bytes, e.g. generated with
 * `openssl rand -base64 32`.
 */
export function parseStorageKeyring(spec: string): StorageKeyring {
  const entries = spec
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);

  if (entries.length === 0) {
    throw new Error('STORAGE_ENCRYPTION_KEYS contains no keys');
  }

  const seen = new Set<string>();
  const keys = entries.map((entry) => {
    const separatorIndex = entry.indexOf(':');
    if (separatorIndex <= 0) {
      throw new Error(
        'STORAGE_ENCRYPTION_KEYS entries must have the form "keyId:base64Key"',
      );
    }

    const id = entry.slice(0, separatorIndex).trim();
    const encodedKey = entry.slice(separatorIndex + 1).trim();

    if (id.length === 0 || Buffer.byteLength(id, 'utf8') > MAX_KEY_ID_LENGTH) {
      throw new Error('STORAGE_ENCRYPTION_KEYS contains an invalid key id');
    }
    if (seen.has(id)) {
      throw new Error(
        `STORAGE_ENCRYPTION_KEYS contains duplicate key id "${id}"`,
      );
    }
    seen.add(id);

    const key = Buffer.from(encodedKey, 'base64');
    if (key.length !== KEY_LENGTH) {
      throw new Error(
        `STORAGE_ENCRYPTION_KEYS key "${id}" must be ${KEY_LENGTH.toString()} bytes of base64 (e.g. \`openssl rand -base64 32\`)`,
      );
    }

    return { id, key };
  });

  const [current] = keys;

  return {
    encrypt: rawKeyring(current.id, current.key, KEY_NAMESPACE),
    // Children only, no generator: a multi-keyring without one cannot
    // encrypt at all, so neither a rotated-out key nor a legacy namespace can
    // ever end up wrapping a new file's data key.
    decrypt: new MultiKeyringNode({
      children: keys.flatMap(({ id, key }) =>
        [KEY_NAMESPACE, ...LEGACY_KEY_NAMESPACES].map((namespace) =>
          rawKeyring(id, key, namespace),
        ),
      ),
    }),
  };
}
