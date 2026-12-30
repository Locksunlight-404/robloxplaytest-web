-- Peer QA Exchange: passcode-free sign-in and per-game ownership codes.
-- Run this BEFORE deploying the matching code. It runs as one transaction, so
-- if any check fails nothing is changed.
begin;

alter table public.exchange_profiles
  add column if not exists claim_locked boolean not null default false;
alter table public.exchange_games
  add column if not exists ownership_verified boolean not null default false;

-- Seeded owners can only be opened with a code from one of their own games.
update public.exchange_profiles p
   set claim_locked = true
 where not p.owner_verified
   and exists (
     select 1 from public.exchange_games g
      where g.owner_profile_id = p.id and g.is_founder_seed
   );

-- Closes the "first person to sign in sets the passcode" hole straight away,
-- even while the old code is still live (this value never matches a passcode).
-- Passcodes are retired, so existing ones stop working too.
update public.exchange_profiles set passcode_hash = 'disabled';

-- Existing sessions on seeded owners cannot be trusted: their first passcode was
-- open to anyone. The owner signs back in with a game code.
update public.exchange_profiles p
   set session_token_hash = null
 where exists (
   select 1 from public.exchange_games g
    where g.owner_profile_id = p.id and g.is_founder_seed
 );

-- One Roblox username may now have several unverified, browser-only profiles,
-- but only ever one verified (or locked) profile.
do $$
declare r record;
begin
  for r in
    select c.conname
      from pg_constraint c
      join pg_attribute a on a.attrelid = c.conrelid and a.attname = 'roblox_user_id'
     where c.conrelid = 'public.exchange_profiles'::regclass
       and c.contype = 'u' and c.conkey = array[a.attnum]
  loop
    execute format('alter table public.exchange_profiles drop constraint %I', r.conname);
  end loop;
  for r in
    select i.indexrelid::regclass as idx
      from pg_index i
      join pg_attribute a on a.attrelid = i.indrelid and a.attname = 'roblox_user_id'
     where i.indrelid = 'public.exchange_profiles'::regclass
       and i.indisunique and not i.indisprimary and i.indpred is null
       and i.indnkeyatts = 1 and i.indkey[0] = a.attnum
  loop
    execute format('drop index %s', r.idx);
  end loop;
end $$;

create unique index if not exists exchange_profiles_one_verified_per_user
  on public.exchange_profiles (roblox_user_id) where (owner_verified or claim_locked);
create index if not exists exchange_profiles_roblox_user_id_idx
  on public.exchange_profiles (roblox_user_id);

do $$
declare id_type text;
begin
  select format_type(atttypid, atttypmod) into id_type
    from pg_attribute
   where attrelid = 'public.exchange_profiles'::regclass and attname = 'id';

  execute format($f$
    create table public.exchange_sessions (
      token_hash text primary key,
      profile_id %s not null references public.exchange_profiles(id) on delete cascade,
      created_at timestamptz not null default now(),
      expires_at timestamptz not null
    )$f$, id_type);
  execute format($f$
    create table public.exchange_challenges (
      secret_hash text primary key,
      purpose text not null check (purpose in ('signin', 'publish')),
      profile_id %s not null references public.exchange_profiles(id) on delete cascade,
      roblox_user_id bigint not null,
      universe_id bigint not null,
      place_id bigint not null,
      creator_type text not null,
      creator_id bigint not null,
      code text not null,
      listing jsonb,
      created_at timestamptz not null default now(),
      expires_at timestamptz not null,
      used_at timestamptz
    )$f$, id_type);
end $$;

create index exchange_sessions_profile_idx on public.exchange_sessions (profile_id);
create index exchange_challenges_expires_idx on public.exchange_challenges (expires_at);

-- Keep everyone else who is currently signed in signed in.
insert into public.exchange_sessions (token_hash, profile_id, expires_at)
select session_token_hash, id, now() + interval '60 days'
  from public.exchange_profiles
 where session_token_hash is not null
on conflict do nothing;

-- Protect the new tables with exactly the rules exchange_profiles already uses.
alter table public.exchange_sessions enable row level security;
alter table public.exchange_challenges enable row level security;
do $$
declare p record; t text; n int := 0; role_list text;
begin
  if not (select relrowsecurity from pg_class where oid = 'public.exchange_profiles'::regclass) then
    raise exception 'exchange_profiles has no row level security. Fix that before running this.';
  end if;
  for p in select * from pg_policies where schemaname = 'public' and tablename = 'exchange_profiles' loop
    if coalesce(p.qual, p.with_check) = 'true' and p.roles && array['public', 'anon', 'authenticated']::name[] then
      raise exception 'Policy "%" leaves exchange_profiles open to everyone. Fix that before running this.', p.policyname;
    end if;
    select string_agg(case when x = 'public' then 'public' else quote_ident(x) end, ', ')
      into role_list from unnest(p.roles) x;
    foreach t in array array['exchange_sessions', 'exchange_challenges'] loop
      execute format('create policy %I on public.%I as %s for %s to %s%s%s',
        p.policyname, t, p.permissive, p.cmd, role_list,
        case when p.qual is null then '' else ' using (' || p.qual || ')' end,
        case when p.with_check is null then '' else ' with check (' || p.with_check || ')' end);
    end loop;
    n := n + 1;
  end loop;
  if n = 0 then
    raise exception 'exchange_profiles has no policies to copy, so the new tables would be unreachable.';
  end if;
end $$;

commit;
