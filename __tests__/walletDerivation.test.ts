import { describe, it, expect } from 'vitest';
import { generateMnemonic, mnemonicToSeedSync, validateMnemonic } from 'bip39';
import { derivePath } from 'ed25519-hd-key';
import { Keypair } from '@solana/web3.js';

const SOLANA_DERIVATION_PATH = "m/44'/501'/0'/0'";

function deriveKeypairFromMnemonic(mnemonic: string): Keypair {
  const seed = mnemonicToSeedSync(mnemonic);
  const { key: derivedSeed } = derivePath(SOLANA_DERIVATION_PATH, seed.toString('hex'));
  // Convert Buffer -> plain Uint8Array for cross-environment compatibility.
  const seedBytes = new Uint8Array(derivedSeed.buffer, derivedSeed.byteOffset, derivedSeed.byteLength);
  return Keypair.fromSeed(seedBytes);
}

describe('Solana mnemonic key derivation', () => {
  it('derives a stable public key from a known mnemonic', () => {
    const mnemonic = generateMnemonic();
    expect(validateMnemonic(mnemonic)).toBe(true);

    const kp1 = deriveKeypairFromMnemonic(mnemonic);
    const kp2 = deriveKeypairFromMnemonic(mnemonic);

    expect(kp1.publicKey.toBase58()).toBe(kp2.publicKey.toBase58());
    expect(kp1.secretKey).toEqual(kp2.secretKey);
  });

  it('produces a valid base58 Solana public key', () => {
    const mnemonic = generateMnemonic();
    const kp = deriveKeypairFromMnemonic(mnemonic);
    const pubkey = kp.publicKey.toBase58();

    expect(pubkey).toMatch(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/);
  });

  it('passes mnemonic >= 12 words', () => {
    for (let i = 0; i < 5; i += 1) {
      const mnemonic = generateMnemonic();
      expect(mnemonic.split(' ').length).toBeGreaterThanOrEqual(12);
    }
  });

  it('rejects an invalid mnemonic safely', () => {
    expect(validateMnemonic('')).toBe(false);
    expect(validateMnemonic('not a real mnemonic')).toBe(false);

    // When the helper receives garbage we should refuse before deriving a
    // (potentially stale or attacker-controlled) keypair.
    const safeDerive = (mnemonic: string) => {
      if (!validateMnemonic(mnemonic)) {
        throw new Error('Invalid mnemonic');
      }
      return deriveKeypairFromMnemonic(mnemonic);
    };

    expect(() => safeDerive('')).toThrow('Invalid mnemonic');
  });
});
