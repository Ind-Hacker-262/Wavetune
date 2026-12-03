import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import type { Track, UserPlaylist } from '../types/music';

let cachedClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return Boolean(url && anonKey);
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(
      process.env.EXPO_PUBLIC_SUPABASE_URL!.trim(),
      process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!.trim(),
      { auth: { persistSession: false } }
    );
  }
  return cachedClient;
}

export type CloudSyncResult = {
  ok: boolean;
  message: string;
};

export async function pushLibraryToSupabase(
  clientId: string,
  favourites: Track[],
  playlists: UserPlaylist[]
): Promise<CloudSyncResult> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      ok: false,
      message: 'Supabase is not configured. Library stays saved locally on this device.',
    };
  }

  try {
    const { error: favErr } = await client.from('wavetune_library').upsert(
      {
        client_id: clientId,
        favourites,
        playlists,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'client_id' }
    );

    if (favErr) {
      return { ok: false, message: `Cloud sync failed: ${favErr.message}` };
    }
    return { ok: true, message: 'Synced playlists & favourites to Supabase.' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Unable to reach Supabase.',
    };
  }
}

export async function pullLibraryFromSupabase(
  clientId: string
): Promise<{ favourites: Track[]; playlists: UserPlaylist[] } | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const { data, error } = await client
      .from('wavetune_library')
      .select('favourites, playlists')
      .eq('client_id', clientId)
      .maybeSingle();

    if (error || !data) return null;
    const favourites = Array.isArray(data.favourites) ? (data.favourites as Track[]) : [];
    const playlists = Array.isArray(data.playlists) ? (data.playlists as UserPlaylist[]) : [];
    return { favourites, playlists };
  } catch {
    return null;
  }
}
