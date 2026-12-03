alter table public.raid_battle_events
  drop constraint if exists raid_battle_events_event_type_check;
alter table public.raid_battle_events
  add constraint raid_battle_events_event_type_check
  check (event_type = any (array[
    'attack','skill','heal','buff','debuff','dodge','defend','damage_taken',
    'potion','charge','resurrect','boss_defeated','boss_unlocked','system',
    'boss_attack','class_selected','round_start','defeat'
  ]));

create or replace function private.log_raid_player_defeat()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  if old.hp > 0 and new.hp = 0 then
    select display_name into v_name from public.profiles where id=new.user_id;
    insert into public.raid_battle_events(actor_id,actor_name,event_type,description,details,created_at)
    values (new.user_id,coalesce(v_name,'Herói'),'defeat',
      coalesce(v_name,'Herói') || ' caiu em batalha e precisa da ajuda de um Clérigo para voltar à batalha.',
      jsonb_build_object('hp',0),clock_timestamp());
  end if;
  return new;
end;
$$;

revoke all on function private.log_raid_player_defeat() from public, anon, authenticated;
drop trigger if exists raid_log_player_defeat on public.raid_players;
create trigger raid_log_player_defeat
after update of hp on public.raid_players
for each row
when (old.hp > 0 and new.hp = 0)
execute function private.log_raid_player_defeat();
