'use client';

import { useState } from 'react';
import { useWallet } from '@/hooks/useWallet';
import { useBalance } from '@/hooks/useBalance';
import { useSocialAuth } from '@/hooks/useSocialAuth';
import { WalletConnectionModal } from '@/components/WalletConnectionModal';
import { AuthenticationModal } from '@/components/AuthenticationModal';
import type { SocialAccount } from '@/types/social';

interface ConnectWalletButtonProps {
  balance?: number; // Optional, will be overridden by real balance
  onContinueSwiping?: () => void; // Callback for when authentication is complete
}

export function ConnectWalletButton({ balance: propBalance, onContinueSwiping }: ConnectWalletButtonProps) {
  const {
    isConnected,
    connectionState,
    error,
    isLoading,
    unlockWallet,
  } = useWallet();

  const { pinderBalance, isLoading: isBalanceLoading } = useBalance();
  const {
    linkedAccounts,
    connectTwitter,
    connectGmail,
    fetchLinkedAccounts,
  } = useSocialAuth();

  const [showWalletModal, setShowWalletModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [unlockPassword, setUnlockPassword] = useState('');

  // Use real balance if wallet is connected, otherwise use prop balance
  const displayBalance = isConnected ? pinderBalance : (propBalance && propBalance > 0 ? propBalance : 0);

  const handleConnectWallet = async () => {
    // `connectionState === 'locked'` indicates that an encrypted vault
    // exists on this device; the user must enter their password to unlock.
    if (connectionState === 'locked') {
      if (!unlockPassword) {
        setShowWalletModal(true);
        return;
      }
      const ok = await unlockWallet(unlockPassword);
      if (ok) {
        await fetchLinkedAccounts();
        setShowWalletModal(false);
        setShowAuthModal(true);
        setUnlockPassword('');
      }
      return;
    }

    // `wallet-not-created` flow opens the wallet creation modal elsewhere
    // (onboarding); for now we just surface it.
    setShowWalletModal(true);
  };

  const handleCreateWallet = () => {
    console.log('Create wallet flow would start here');
    setShowWalletModal(false);
  };

  const handleRetryConnection = () => {
    void handleConnectWallet();
  };

  const handleConnectTwitter = async () => {
    try {
      await connectTwitter();
    } catch (error) {
      console.error('Failed to connect Twitter:', error);
    }
  };

  const handleConnectGmail = async () => {
    try {
      await connectGmail();
    } catch (error) {
      console.error('Failed to connect Gmail:', error);
    }
  };

  const handleSelectAccount = (account: SocialAccount) => {
    console.log('Selected account:', account);
    setShowAuthModal(false);
    onContinueSwiping?.();
  };

  const handleButtonClick = () => {
    if (!isConnected) {
      setShowWalletModal(true);
      return;
    }

    setShowAuthModal(true);
  };

  return (
    <>
      <button
        type="button"
        className="btn-block flex items-center justify-between gap-4 px-5 py-2.5 text-xs uppercase tracking-[0.35em]"
        onClick={handleButtonClick}
        disabled={isLoading || isBalanceLoading}
        aria-label={isConnected ? 'Confirm social account to continue swiping' : 'Connect wallet to continue swiping'}
      >
        {displayBalance > 0 && (
          <div className="flex items-center gap-2 text-base tracking-normal">
            <span className="font-bold">{displayBalance.toFixed(2)}</span>
            <span className="text-sm opacity-80">$PINDER</span>
          </div>
        )}
        {displayBalance > 0 && <div className="hidden h-5 w-px bg-white/15 sm:block" />}
        <div className="flex items-center gap-2">
          {isConnected ? (
            <>
              <div className="w-2 h-2 bg-green-400 rounded-full" />
              <span className="text-[0.65rem] tracking-[0.4em] opacity-80">
                Continue Swiping
              </span>
            </>
          ) : connectionState === 'locked' ? (
            <span className="text-[0.65rem] tracking-[0.4em] text-white">
              {isLoading || isBalanceLoading ? 'Loading…' : 'Unlock Wallet'}
            </span>
          ) : (
            <span className="text-[0.65rem] tracking-[0.4em] text-white">
              {isLoading || isBalanceLoading ? 'Loading…' : 'Connect Wallet'}
            </span>
          )}
        </div>
      </button>

      <WalletConnectionModal
        isOpen={showWalletModal}
        onClose={() => {
          setShowWalletModal(false);
          setUnlockPassword('');
        }}
        connectionState={connectionState}
        error={error}
        unlockPassword={unlockPassword}
        onUnlockPasswordChange={setUnlockPassword}
        onUnlock={async () => {
          await handleConnectWallet();
        }}
        onConnectWallet={handleConnectWallet}
        onCreateWallet={handleCreateWallet}
        onRetryConnection={handleRetryConnection}
        isLoading={isLoading}
      />

      <AuthenticationModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
      />
    </>
  );
}
