'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';

export default function AuthCallback() {
  const router = useRouter();
  const { refreshProfile } = useAuth();
  const [isProcessing, setIsProcessing] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleAuthCallback = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        
        if (error) {
          console.error('Auth callback error:', error);
          setError('Authentication failed. Please try again.');
          return;
        }

        if (data.session) {
          const user = data.session.user;
          const provider = user.app_metadata?.provider;

          if (provider && (provider === 'google' || provider === 'twitter')) {
            const providerUserId =
              (user.user_metadata?.provider_id as string | undefined) ??
              (user.user_metadata?.sub as string | undefined) ??
              user.id;

            const socialAccountData = {
              user_id: user.id,
              provider,
              provider_user_id: providerUserId,
              handle:
                user.user_metadata?.full_name ??
                user.user_metadata?.name ??
                user.email?.split('@')[0] ??
                null,
              email: user.email ?? null,
              verified: Boolean(user.email_confirmed_at),
            };

            const { error: socialError } = await supabase
              .from('social_accounts')
              .upsert(socialAccountData, {
                onConflict: 'user_id,provider',
              });

            if (socialError) {
              console.error('Error creating social account:', socialError);
            }
          }

          await refreshProfile();

          const { data: profile } = await supabase
            .from('profiles')
            .select('id')
            .eq('id', user.id)
            .maybeSingle();

          if (profile) {
            router.push('/swipe');
          } else {
            router.push('/onboarding');
          }
        } else {
          setError('No session found. Please try logging in again.');
        }
      } catch (err) {
        console.error('Error in auth callback:', err);
        setError('An unexpected error occurred. Please try again.');
      } finally {
        setIsProcessing(false);
      }
    };

    handleAuthCallback();
  }, [router, refreshProfile]);

  if (isProcessing) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto mb-4"></div>
          <p className="text-white">Completing authentication...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="bg-red-500/20 border border-red-500/20 rounded-lg p-4 mb-6">
            <p className="text-red-400">{error}</p>
          </div>
          <button
            onClick={() => router.push('/')}
            className="bg-white hover:bg-white/90 text-gray-900 px-6 py-3 rounded-lg font-medium transition-colors"
          >
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  return null;
}
