create table if not exists public.raid_battle_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_name text not null check (char_length(trim(actor_name)) between 1 and 80),
  event_type text not null check (event_type in (
    'attack', 'skill', 'heal', 'buff', 'debuff', 'dodge',
    'defend', 'damage_taken', 'potion', 'charge', 'resurrect',
    'boss_defeated', 'boss_unlocked', 'system'
  )),
  description text not null check (char_length(trim(description)) between 1 and 500),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists raid_battle_events_created_at_idx
  on public.raid_battle_events(created_at desc);
create index if not exists raid_battle_events_actor_idx
  on public.raid_battle_events(actor_id);

alter table public.raid_battle_events enable row level security;
revoke all on public.raid_battle_events from anon, authenticated;
grant select on public.raid_battle_events to authenticated;

drop policy if exists "Raid participants can read battle log" on public.raid_battle_events;
create policy "Raid participants can read battle log"
  on public.raid_battle_events
  for select
  to authenticated
  using ((select private.is_raid_chat_participant()));

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'raid_battle_events'
  ) then
    alter publication supabase_realtime add table public.raid_battle_events;
  end if;
end
$$;
