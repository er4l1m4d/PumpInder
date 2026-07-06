'use client';

const BACKUP_STORAGE_KEY = 'pinder_wallet_backup';
const WALLET_VAULT_KEY = 'pinder_wallet_vault';
const PBKDF2_ITERATIONS = 250000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export type SecureEnvelope = {
  ciphertext: string;
  iv: string;
  salt: string;
  iterations: number;
  createdAt: string;
};

export type PhraseBackupPayload = SecureEnvelope;

const bufferToBase64 = (buffer: ArrayBuffer): string => {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
};

const base64ToBuffer = (value: string): ArrayBuffer => {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
};

const toArrayBuffer = (view: Uint8Array): ArrayBuffer => {
  const copy = new Uint8Array(view);
  return copy.buffer as ArrayBuffer;
};

const deriveKey = async (
  password: string,
  salt: ArrayBuffer,
  iterations: number,
  keyUsages: KeyUsage[]
): Promise<CryptoKey> => {
  const passwordBytes = encoder.encode(password);
  const baseKey = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(passwordBytes),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    keyUsages
  );
};

export const encryptPhrase = async (phrase: string, password: string): Promise<PhraseBackupPayload> => {
  if (!phrase) throw new Error('Missing secret phrase');
  if (!password || password.length < 8) {
    throw new Error('Password must be at least 8 characters');
  }

  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const ivBytes = crypto.getRandomValues(new Uint8Array(12));
  const phraseBytes = encoder.encode(phrase);

  const key = await deriveKey(password, toArrayBuffer(saltBytes), PBKDF2_ITERATIONS, ['encrypt']);
  const cipherBuffer = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(ivBytes),
    },
    key,
    toArrayBuffer(phraseBytes)
  );

  return {
    ciphertext: bufferToBase64(cipherBuffer),
    iv: bufferToBase64(ivBytes.buffer),
    salt: bufferToBase64(saltBytes.buffer),
    iterations: PBKDF2_ITERATIONS,
    createdAt: new Date().toISOString(),
  };
};

export const decryptPhrase = async (payload: PhraseBackupPayload, password: string): Promise<string> => {
  const saltBuffer = base64ToBuffer(payload.salt);
  const ivBuffer = base64ToBuffer(payload.iv);
  const cipherBuffer = base64ToBuffer(payload.ciphertext);

  const key = await deriveKey(password, saltBuffer, payload.iterations, ['decrypt']);
  const decryptedBuffer = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: ivBuffer,
    },
    key,
    cipherBuffer
  );

  return decoder.decode(decryptedBuffer);
};

export const storePhraseBackup = (payload: PhraseBackupPayload) => {
  if (typeof window === 'undefined') return;
  localStorage.setItem(BACKUP_STORAGE_KEY, JSON.stringify(payload));
};

export const loadPhraseBackup = (): PhraseBackupPayload | null => {
  if (typeof window === 'undefined') return null;
  const stored = localStorage.getItem(BACKUP_STORAGE_KEY);
  if (!stored) return null;
  try {
    return JSON.parse(stored) as PhraseBackupPayload;
  } catch (error) {
    console.warn('Invalid phrase backup payload', error);
    return null;
  }
};

export const hasPhraseBackup = (): boolean => {
  if (typeof window === 'undefined') return false;
  return Boolean(localStorage.getItem(BACKUP_STORAGE_KEY));
};

export const clearPhraseBackup = () => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(BACKUP_STORAGE_KEY);
};

// ---------------------------------------------------------------
// Generic secure-envelope helpers used to encrypt wallet secrets
// at rest in localStorage. Reuses the same PBKDF2+AES-GCM crypto.
// ---------------------------------------------------------------

export const encryptSecretJson = async <T>(
  value: T,
  password: string,
): Promise<SecureEnvelope> => {
  if (!password || password.length < 8) {
    throw new Error('Password must be at least 8 characters');
  }

  const plaintext = JSON.stringify(value);
  if (!plaintext) {
    throw new Error('Refusing to encrypt an empty payload');
  }

  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const ivBytes = crypto.getRandomValues(new Uint8Array(12));
  const plaintextBytes = encoder.encode(plaintext);

  const key = await deriveKey(password, toArrayBuffer(saltBytes), PBKDF2_ITERATIONS, ['encrypt']);
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(ivBytes) },
    key,
    toArrayBuffer(plaintextBytes),
  );

  return {
    ciphertext: bufferToBase64(cipherBuffer),
    iv: bufferToBase64(ivBytes.buffer),
    salt: bufferToBase64(saltBytes.buffer),
    iterations: PBKDF2_ITERATIONS,
    createdAt: new Date().toISOString(),
  };
};

export const decryptSecretJson = async <T>(
  envelope: SecureEnvelope,
  password: string,
): Promise<T> => {
  const saltBuffer = base64ToBuffer(envelope.salt);
  const ivBuffer = base64ToBuffer(envelope.iv);
  const cipherBuffer = base64ToBuffer(envelope.ciphertext);

  const key = await deriveKey(password, saltBuffer, envelope.iterations, ['decrypt']);
  const decryptedBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: ivBuffer },
    key,
    cipherBuffer,
  );

  return JSON.parse(decoder.decode(decryptedBuffer)) as T;
};

export const storeWalletVault = (envelope: SecureEnvelope) => {
  if (typeof window === 'undefined') return;
  localStorage.setItem(WALLET_VAULT_KEY, JSON.stringify(envelope));
};

export const loadWalletVault = (): SecureEnvelope | null => {
  if (typeof window === 'undefined') return null;
  const stored = localStorage.getItem(WALLET_VAULT_KEY);
  if (!stored) return null;
  try {
    return JSON.parse(stored) as SecureEnvelope;
  } catch (error) {
    console.warn('Invalid wallet vault payload', error);
    return null;
  }
};

export const hasWalletVault = (): boolean => {
  if (typeof window === 'undefined') return false;
  return Boolean(localStorage.getItem(WALLET_VAULT_KEY));
};

export const clearWalletVault = () => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(WALLET_VAULT_KEY);
};
