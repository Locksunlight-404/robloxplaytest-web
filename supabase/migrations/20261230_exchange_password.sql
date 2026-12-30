-- Optional passwords for verified accounts. Run this BEFORE deploying the matching code.
begin;

-- Slows down password guessing.
alter table public.exchange_profiles
  add column if not exists password_failed_count integer not null default 0,
  add column if not exists password_locked_until timestamptz;

-- Which sessions were opened with a game code (allowed to reset the password).
alter table public.exchange_sessions
  add column if not exists via_code boolean not null default false;

-- The owner's Roblox account was verified on 30 Dec 2026 with a code in Vault Chaos,
-- and Roblox lists the same account as the creator of Dino Drive.
update public.exchange_games g
   set ownership_verified = true
  from public.exchange_profiles p
 where p.id = g.owner_profile_id
   and p.owner_verified
   and p.roblox_user_id = 1571528703
   and g.universe_id = 10792915337;

commit;
