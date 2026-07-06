'use client';

import { useState, useEffect, useCallback } from 'react';
import { Keypair } from '@solana/web3.js';
import { mnemonicToSeedSync } from 'bip39';
import { derivePath } from 'ed25519-hd-key';
import {
  encryptSecretJson,
  decryptSecretJson,
  storeWalletVault,
  loadWalletVault,
  hasWalletVault,
  clearWalletVault,
} from '@/utils/phraseVault';

export interface WalletInfo {
  publicKey: string;
  secretPhrase: string;
}

export type WalletConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'wallet-not-created'
  | 'connection-failed'
  | 'wallet-unavailable'
  | 'locked';

export interface WalletState {
  wallet: WalletInfo | null;
  isLoading: boolean;
  connectionState: WalletConnectionState;
  error: string | null;
}

export function useWallet() {
  const [wallet, setWallet] = useState<WalletInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [connectionState, setConnectionState] = useState<WalletConnectionState>('disconnected');
  const [error, setError] = useState<string | null>(null);

  // On mount we do NOT decrypt anything. We only discover whether an encrypted
  // vault exists. The plaintext passphrase only enters memory after an explicit
  // unlock attempt.
  useEffect(() => {
    const discoverWallet = () => {
      try {
        if (hasWalletVault()) {
          setConnectionState('locked');
        } else if (typeof localStorage !== 'undefined' && localStorage.getItem('pinder_wallet')) {
          // Legacy plaintext wallet from an older build. Force the user to
          // re-create it under the encrypted format.
          localStorage.removeItem('pinder_wallet');
          setConnectionState('wallet-not-created');
        } else {
          setConnectionState('wallet-not-created');
        }
      } catch (loadError) {
        console.error('Error discovering wallet:', loadError);
        setError('Failed to load wallet data');
        setConnectionState('wallet-unavailable');
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem('pinder_wallet');
          clearWalletVault();
        }
      } finally {
        setIsLoading(false);
      }
    };

    setTimeout(discoverWallet, 0);
  }, []);

  const connectWallet = useCallback(async (): Promise<boolean> => {
    // The new wallet shape requires a password to unlock. Flow-stoppers from
    // older call-sites that invoke connectWallet without a password should
    // surface a clear error.
    setError('connectWallet() now requires a password. Use unlockWallet(password).');
    setConnectionState('connection-failed');
    return false;
  }, []);

  const unlockWallet = useCallback(async (password: string): Promise<boolean> => {
    setConnectionState('connecting');
    setError(null);

    try {
      const envelope = loadWalletVault();
      if (!envelope) {
        setConnectionState('wallet-not-created');
        return false;
      }

      const info = await decryptSecretJson<WalletInfo>(envelope, password);
      if (!info.publicKey || !info.secretPhrase) {
        throw new Error('Decrypted wallet is missing required fields');
      }

      setWallet(info);
      setConnectionState('connected');
      return true;
    } catch (unlockError) {
      console.error('Failed to unlock wallet:', unlockError);
      setError('Incorrect password or corrupted wallet vault');
      setConnectionState('locked');
      return false;
    }
  }, []);

  const disconnectWallet = useCallback(() => {
    setWallet(null);
    setConnectionState('locked');
    setError(null);
  }, []);

  const createWallet = useCallback((mnemonic: string): WalletInfo => {
    const seed = mnemonicToSeedSync(mnemonic);
    const derivationPath = "m/44'/501'/0'/0'";
    const { key: derivedKey } = derivePath(derivationPath, seed.toString('hex'));
    const seedBytes = new Uint8Array(
      derivedKey.buffer,
      derivedKey.byteOffset,
      derivedKey.byteLength,
    );
    const keypair = Keypair.fromSeed(seedBytes);

    return {
      publicKey: keypair.publicKey.toBase58(),
      secretPhrase: mnemonic,
    };
  }, []);

  // Persist the wallet as an encrypted envelope. The plaintext mnemonic is
  // never written to localStorage.
  const saveWallet = useCallback(async (
    walletData: WalletInfo,
    password: string,
  ): Promise<void> => {
    if (!password || password.length < 8) {
      throw new Error('Password must be at least 8 characters');
    }

    const envelope = await encryptSecretJson<WalletInfo>(walletData, password);
    storeWalletVault(envelope);

    setWallet(walletData);
    setConnectionState('connected');
    setError(null);
  }, []);

  const clearWallet = useCallback(() => {
    setWallet(null);
    setConnectionState('wallet-not-created');
    setError(null);
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('pinder_wallet');
    }
    clearWalletVault();
  }, []);

  const getKeypair = useCallback((): Keypair | null => {
    if (!wallet) return null;

    try {
      const seed = mnemonicToSeedSync(wallet.secretPhrase);
      const derivationPath = "m/44'/501'/0'/0'";
      const { key: derivedKey } = derivePath(derivationPath, seed.toString('hex'));
      const seedBytes = new Uint8Array(
        derivedKey.buffer,
        derivedKey.byteOffset,
        derivedKey.byteLength,
      );
      return Keypair.fromSeed(seedBytes);
    } catch (error) {
      console.error('Error deriving keypair:', error);
      setError('Failed to derive keypair');
      return null;
    }
  }, [wallet]);

  return {
    wallet,
    isLoading,
    connectionState,
    error,
    createWallet,
    saveWallet,
    clearWallet,
    connectWallet,
    unlockWallet,
    disconnectWallet,
    getKeypair,
    hasWallet: hasWalletVault(),
    isConnected: connectionState === 'connected',
  };
}
