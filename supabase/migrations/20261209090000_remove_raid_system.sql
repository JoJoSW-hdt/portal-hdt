-- Remove the discontinued Christmas raid feature and its stored gameplay data.
-- This intentionally removes only raid-specific tables and routines. Member accounts,
-- profiles, badges, EXP, daily battle pass, news, and community data are untouched.

drop table if exists
  public.raid_battle_events,
  public.raid_boss_progress,
  public.raid_chat_messages,
  public.raid_game_state,
  public.raid_players,
  public.raid_registrations,
  public.raid_reward_eligibility
cascade;

do $$
declare
  routine record;
begin
  for routine in
    select p.oid::regprocedure as signature
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')
      and (
        p.proname ilike 'raid\_%' escape '\'
        or p.proname ilike '%\_raid\_%' escape '\'
        or p.proname in (
          'advance_raid_day',
          'apply_raid_boss_damage',
          'capture_raid_victory_rewards',
          'is_raid_chat_participant',
          'log_raid_player_defeat',
          'resolve_raid_daily_turn'
        )
      )
  loop
    execute format('drop function if exists %s cascade', routine.signature);
  end loop;
end;
$$;
