import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { removeSocialAccount } from '@/lib/socialAuthStore';

async function getSupabaseServerClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return null;
  }

  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export async function POST(request: Request) {
  const { wallet, provider } = await request.json();

  if (!wallet) {
    return NextResponse.json({ error: 'Missing wallet' }, { status: 400 });
  }

  if (!provider) {
    return NextResponse.json({ error: 'Missing provider' }, { status: 400 });
  }

  const supabase = await getSupabaseServerClient();

  if (!supabase) {
    return NextResponse.json({ error: 'Supabase not configured' }, { status: 503 });
  }

  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('wallet_public_key')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError || !profile?.wallet_public_key || profile.wallet_public_key !== wallet) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const success = await removeSocialAccount(wallet, provider);

    if (!success) {
      return NextResponse.json({ error: 'Failed to remove social account' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error removing social account:', error);
    return NextResponse.json({ error: 'Failed to remove social account' }, { status: 500 });
  }
}