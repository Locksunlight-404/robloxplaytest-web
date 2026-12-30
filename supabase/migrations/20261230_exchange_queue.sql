-- "Test one, get one" queue. Run this BEFORE deploying the matching code.
-- exchange_games.credits_remaining now means "turns left in the queue".
-- Points (exchange_profiles.qa_points) are no longer used, but are kept.
begin;

alter table public.exchange_games
  add column if not exists queued_at timestamptz not null default now();
update public.exchange_games set queued_at = created_at;

create index if not exists idx_exchange_games_queue
  on public.exchange_games (queued_at) where (active and credits_remaining > 0);

-- Turns earned by people who have not added a game yet.
alter table public.exchange_profiles
  add column if not exists banked_turns integer not null default 0 check (banked_turns >= 0);

commit;
