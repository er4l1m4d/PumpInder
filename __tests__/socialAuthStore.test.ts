import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  listSocialAccounts,
  upsertSocialAccount,
  removeSocialAccount,
  hasLinkedSocialAccounts,
  getSocialAccount,
} from '@/lib/socialAuthStore';

vi.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: vi.fn(),
  },
}));

import { supabase } from '@/lib/supabase';
const mockRpc = vi.mocked(supabase.rpc);

beforeEach(() => {
  vi.clearAllMocks();
  // Ensure env vars are not set so the store falls back to unconfigured behavior
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
});

describe('socialAuthStore – unconfigured Supabase', () => {
  it('listSocialAccounts returns empty array when Supabase is not configured', async () => {
    const accounts = await listSocialAccounts('wallet-123');
    expect(accounts).toEqual([]);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('upsertSocialAccount returns null when Supabase is not configured', async () => {
    const result = await upsertSocialAccount('wallet-123', {
      wallet_public_key: 'wallet-123',
      provider: 'twitter',
      provider_user_id: 'tw-123',
      handle: '@test',
      verified: true,
    });
    expect(result).toBeNull();
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('removeSocialAccount returns false when Supabase is not configured', async () => {
    const result = await removeSocialAccount('wallet-123', 'twitter');
    expect(result).toBe(false);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('hasLinkedSocialAccounts returns false when Supabase is not configured', async () => {
    const result = await hasLinkedSocialAccounts('wallet-123');
    expect(result).toBe(false);
  });

  it('getSocialAccount returns null when Supabase is not configured', async () => {
    const result = await getSocialAccount('wallet-123', 'twitter');
    expect(result).toBeNull();
  });
});

describe('socialAuthStore – configured Supabase', () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
  });

  it('listSocialAccounts calls rpc with correct wallet', async () => {
    mockRpc.mockResolvedValue({ data: [{ provider: 'twitter' }], error: null });
    const accounts = await listSocialAccounts('wallet-abc');
    expect(mockRpc).toHaveBeenCalledWith('get_user_social_accounts', { user_wallet: 'wallet-abc' });
    expect(accounts).toEqual([{ provider: 'twitter' }]);
  });

  it('listSocialAccounts returns empty array on rpc error', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'db error' } });
    const accounts = await listSocialAccounts('wallet-abc');
    expect(accounts).toEqual([]);
  });

  it('removeSocialAccount calls rpc with correct params', async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });
    const result = await removeSocialAccount('wallet-abc', 'gmail');
    expect(mockRpc).toHaveBeenCalledWith('remove_social_account', {
      user_wallet: 'wallet-abc',
      provider_type: 'gmail',
    });
    expect(result).toBe(true);
  });

  it('hasLinkedSocialAccounts returns true when rpc returns true', async () => {
    mockRpc.mockResolvedValue({ data: true, error: null });
    const result = await hasLinkedSocialAccounts('wallet-abc');
    expect(result).toBe(true);
  });
});
