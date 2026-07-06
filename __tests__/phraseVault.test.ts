import { describe, it, expect } from 'vitest';
import {
  encryptPhrase,
  decryptPhrase,
  encryptSecretJson,
  decryptSecretJson,
  storeWalletVault,
  loadWalletVault,
  hasWalletVault,
  clearWalletVault,
  storePhraseBackup,
  loadPhraseBackup,
  hasPhraseBackup,
  clearPhraseBackup,
} from '@/utils/phraseVault';

describe('phraseVault – encryptPhrase / decryptPhrase', () => {
  it('round-trips a secret phrase through encrypt and decrypt', async () => {
    const phrase = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
    const password = 'test-password-123';

    const envelope = await encryptPhrase(phrase, password);
    const decrypted = await decryptPhrase(envelope, password);

    expect(decrypted).toBe(phrase);
  });

  it('produces different ciphertext for same phrase (random salt + IV)', async () => {
    const phrase = 'hello world this is a test mnemonic phrase for encryption';
    const password = 'secure-password-456';

    const e1 = await encryptPhrase(phrase, password);
    const e2 = await encryptPhrase(phrase, password);

    expect(e1.ciphertext).not.toBe(e2.ciphertext);
    expect(e1.iv).not.toBe(e2.iv);
    expect(e1.salt).not.toBe(e2.salt);
  });

  it('rejects wrong password', async () => {
    const phrase = 'secret recovery phrase words go here for testing';
    const envelope = await encryptPhrase(phrase, 'correct-password');

    await expect(decryptPhrase(envelope, 'wrong-password')).rejects.toThrow();
  });

  it('throws when phrase is empty', async () => {
    await expect(encryptPhrase('', 'password')).rejects.toThrow('Missing secret phrase');
  });

  it('throws when password is too short', async () => {
    await expect(encryptPhrase('valid phrase', 'short')).rejects.toThrow('Password must be at least 8 characters');
  });
});

describe('phraseVault – encryptSecretJson / decryptSecretJson', () => {
  it('round-trips a JSON object', async () => {
    const data = { secretKey: 'abc-123', mnemonic: 'word1 word2 word3' };
    const password = 'json-password-789';

    const envelope = await encryptSecretJson(data, password);
    const decrypted = await decryptSecretJson<typeof data>(envelope, password);

    expect(decrypted).toEqual(data);
  });

  it('round-trips an array', async () => {
    const data = [1, 2, 3, 'four', { five: 6 }];
    const envelope = await encryptSecretJson(data, 'array-password');
    const decrypted = await decryptSecretJson<typeof data>(envelope, 'array-password');

    expect(decrypted).toEqual(data);
  });

  it('throws when password is too short', async () => {
    await expect(encryptSecretJson({ a: 1 }, 'short')).rejects.toThrow('Password must be at least 8 characters');
  });

  it('rejects wrong password for JSON', async () => {
    const envelope = await encryptSecretJson({ secret: true }, 'correct-password');
    await expect(decryptSecretJson(envelope, 'wrong-password')).rejects.toThrow();
  });
});

describe('phraseVault – localStorage wrappers', () => {
  it('storeWalletVault / loadWalletVault round-trips', () => {
    const envelope = {
      ciphertext: 'abc',
      iv: 'def',
      salt: 'ghi',
      iterations: 250000,
      createdAt: '2025-01-01T00:00:00.000Z',
    };

    storeWalletVault(envelope);
    expect(hasWalletVault()).toBe(true);

    const loaded = loadWalletVault();
    expect(loaded).toEqual(envelope);

    clearWalletVault();
    expect(hasWalletVault()).toBe(false);
    expect(loadWalletVault()).toBeNull();
  });

  it('storePhraseBackup / loadPhraseBackup round-trips', () => {
    const backup = {
      ciphertext: 'xyz',
      iv: 'uvw',
      salt: 'rst',
      iterations: 250000,
      createdAt: '2025-06-01T00:00:00.000Z',
    };

    storePhraseBackup(backup);
    expect(hasPhraseBackup()).toBe(true);

    const loaded = loadPhraseBackup();
    expect(loaded).toEqual(backup);

    clearPhraseBackup();
    expect(hasPhraseBackup()).toBe(false);
    expect(loadPhraseBackup()).toBeNull();
  });

  it('loadWalletVault returns null when nothing stored', () => {
    clearWalletVault();
    expect(loadWalletVault()).toBeNull();
  });
});
