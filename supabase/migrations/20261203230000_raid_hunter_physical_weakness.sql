alter table public.raid_game_state
  add column if not exists physical_weakness_until date;

do $migration$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  v_def := pg_get_functiondef('public.raid_perform_action(text,text,integer)'::regprocedure);

  v_old := $old$  v_multiplier numeric := 1;
  v_weakness numeric := 1;$old$;
  v_new := $new$  v_multiplier numeric := 1;
  v_weakness numeric := 1;
  v_physical_multiplier numeric := 1;$new$;
  if position(v_old in v_def)=0 then raise exception 'Raid multiplier variables not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := $old$    v_description := v_name || ' atacou ' || v_boss.boss_name;
    v_event_type := 'attack';$old$;
  v_new := $new$    v_description := v_name || ' atacou ' || v_boss.boss_name;
    v_event_type := 'attack';

    -- A weakness found by any Hunter benefits every basic attack until the
    -- end of the current São Paulo day.
    if v_state.physical_weakness_until >= v_today then
      v_physical_multiplier := 3;
    elsif v_player.class_key='hunter' and random() < 0.20 then
      v_physical_multiplier := 3;
      update public.raid_game_state
        set physical_weakness_until=v_today,updated_at=now()
        where id=true;
      insert into public.raid_battle_events(actor_id,actor_name,event_type,description,details)
        values (v_uid,v_name,'weakness_found',
          v_name || ' descobriu um ponto fraco físico de ' || v_boss.boss_name ||
          '! Todos os ataques básicos causarão 3x de dano até o fim do dia.',
          jsonb_build_object('boss',v_boss.boss_name,'chance',0.20,
            'basic_attack_multiplier',3,'expires_on',v_today));
    end if;$new$;
  if position(v_old in v_def)=0 then raise exception 'Raid basic attack block not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := $old$    v_damage := round(v_base * v_multiplier * v_weakness)::integer;$old$;
  v_new := $new$    v_damage := round(v_base * v_multiplier * v_weakness * v_physical_multiplier)::integer;$new$;
  if position(v_old in v_def)=0 then raise exception 'Raid damage calculation not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := $old$        'weakness_multiplier',v_weakness,'charge_multiplier',v_multiplier));$old$;
  v_new := $new$        'weakness_multiplier',v_weakness,'charge_multiplier',v_multiplier,
        'physical_weakness_multiplier',v_physical_multiplier));$new$;
  if position(v_old in v_def)=0 then raise exception 'Raid event details not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  execute v_def;
end
$migration$;
