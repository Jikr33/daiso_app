-- DAISO-REWRITE-08-FAVORITES: server-validated favorites (LOCAL ARTIFACT ONLY).
-- NOT APPLIED TO PROD: applying this file requires the owner's explicit yes.
-- Until applied, the client persists favorites locally (lib/favorites.ts +
-- lib/favorites-store.tsx) and merges on login client-side.

create table if not exists public.favorites (
  user_id uuid not null primary key references auth.users (id) on delete cascade,
  product_ids text[] not null default '{}',
  updated_at timestamptz not null default now()
);

alter table public.favorites enable row level security;

-- Owners see and edit only their own row; user_id always comes from auth.uid(),
-- never from a client field (no client user_id exposure).
drop policy if exists "favorites select own" on public.favorites;
create policy "favorites select own" on public.favorites
  for select using (auth.uid() = user_id);

drop policy if exists "favorites upsert own" on public.favorites;
create policy "favorites upsert own" on public.favorites
  for insert with check (auth.uid() = user_id);

drop policy if exists "favorites update own" on public.favorites;
create policy "favorites update own" on public.favorites
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "favorites delete own" on public.favorites;
create policy "favorites delete own" on public.favorites
  for delete using (auth.uid() = user_id);

-- Merge-on-login RPC: unions the signed-in account's favorites with the guest
-- device list, deduplicated, account order first. The user is taken from
-- auth.uid() server-side; the client never sends a user_id. The guest device
-- rows are removed after the merge (claim semantics, like guest orders).
create or replace function public.merge_guest_favorites(p_device_id text)
returns text[]
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_account text[] := '{}';
  v_guest text[] := '{}';
  v_merged text[] := '{}';
  v_id text;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;
  if p_device_id is null or p_device_id !~ '^gst-[0-9a-f]{32}$' then
    raise exception 'invalid_device_id';
  end if;

  -- Guest favorites for this device live in a device-scoped table.
  select coalesce(array_agg(product_id order by added_at), '{}')
    into v_guest
    from public.favorites_guest_devices
   where device_id = p_device_id;

  select coalesce(product_ids, '{}') into v_account from public.favorites where user_id = v_user;

  v_merged := v_account;
  foreach v_id in array v_guest loop
    if not (v_id = any(v_merged)) then
      v_merged := array_append(v_merged, v_id);
    end if;
  end loop;

  insert into public.favorites (user_id, product_ids, updated_at)
  values (v_user, v_merged, now())
  on conflict (user_id) do update set product_ids = excluded.product_ids, updated_at = now();

  delete from public.favorites_guest_devices where device_id = p_device_id;
  return v_merged;
end;
$$;

-- Device-scoped guest favorites (the local store until the user signs in).
create table if not exists public.favorites_guest_devices (
  device_id text not null check (device_id ~ '^gst-[0-9a-f]{32}$'),
  product_id text not null,
  added_at timestamptz not null default now(),
  primary key (device_id, product_id)
);

alter table public.favorites_guest_devices enable row level security;
