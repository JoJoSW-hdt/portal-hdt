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
      coalesce(v_name,'Herói') || ' caiu em batalha e precisa da ajuda de um Clérigo para voltar.',
      jsonb_build_object('hp',0),clock_timestamp());
  end if;
  return new;
end;
$$;