-- Optional Supabase schema for WaveTune cloud library sync
-- Run in your Supabase SQL Editor if you set EXPO_PUBLIC_SUPABASE_URL & EXPO_PUBLIC_SUPABASE_ANON_KEY.
-- NOTE: For multi-user production deployments, enable Supabase Auth and scope RLS to auth.uid().

create table if not exists public.wavetune_library (
  client_id text primary key,
  favourites jsonb not null default '[]'::jsonb,
  playlists jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.wavetune_library enable row level security;

-- Personal single-user / anonymous device-key policy (replace with auth.uid() = user_id for public apps)
create policy "Allow personal device sync"
  on public.wavetune_library
  for all
  using (true)
  with check (true);
