import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { listSocialAccounts } from '@/lib/socialAuthStore';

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

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const wallet = searchParams.get('wallet');

  if (!wallet) {
    return NextResponse.json(
      { error: 'Missing wallet parameter' },
      { status: 400 },
    );
  }

  const supabase = await getSupabaseServerClient();

  if (!supabase) {
    return NextResponse.json({ accounts: [] });
  }

  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 },
    );
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('wallet_public_key')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) {
    console.error('Error looking up profile for auth check:', profileError);
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 },
    );
  }

  if (!profile?.wallet_public_key || profile.wallet_public_key !== wallet) {
    return NextResponse.json(
      { error: 'Forbidden: wallet does not belong to authenticated user' },
      { status: 403 },
    );
  }

  try {
    const accounts = await listSocialAccounts(wallet);
    return NextResponse.json({ accounts });
  } catch (error) {
    console.error('Error fetching social accounts:', error);
    return NextResponse.json({ accounts: [] });
  }
}