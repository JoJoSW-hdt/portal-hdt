-- Make every damaging hit provoke an immediate boss retaliation.
-- Knight takes half damage; Hunter keeps a 30% chance to dodge completely.
do $migration$
declare
  v_definition text;
  v_old text;
  v_new text;
begin
  select pg_get_functiondef('public.raid_perform_action(text,text,integer)'::regprocedure)
    into v_definition;

  v_old := '  v_remaining integer;';
  v_new := '  v_remaining integer;
  v_counter_damage integer := 0;
  v_counter_dodged boolean := false;';
  if position(v_old in v_definition) = 0 then
    raise exception 'Could not find raid action declaration anchor.';
  end if;
  v_definition := replace(v_definition, v_old, v_new);

  v_old := $anchor$      jsonb_build_object('damage',v_damage,'boss',v_boss.boss_name,'boss_hp',v_next_hp,
        'weakness_multiplier',v_weakness,'charge_multiplier',v_multiplier));

  if v_next_hp <= 0 then$anchor$;
  v_new := $replacement$      jsonb_build_object('damage',v_damage,'boss',v_boss.boss_name,'boss_hp',v_next_hp,
        'weakness_multiplier',v_weakness,'charge_multiplier',v_multiplier));

  -- A living boss immediately retaliates against the hero who just hit it.
  if v_next_hp > 0 then
    v_counter_damage := case v_boss.boss_index
      when 1 then 105 when 2 then 125 when 3 then 145 else 165 end;
    v_counter_dodged := false;

    if v_player.class_key = 'hunter' and random() < 0.30 then
      v_counter_dodged := true;
    elsif v_player.class_key = 'knight' then
      v_counter_damage := greatest(1, round(v_counter_damage * 0.50)::integer);
    end if;

    if v_counter_dodged then
      insert into public.raid_battle_events(actor_id,actor_name,event_type,description,details)
      values (v_uid,v_name,'dodge',
        v_name || ' esquivou do contra-ataque imediato de ' || v_boss.boss_name || '!',
        jsonb_build_object('boss',v_boss.boss_name,'counterattack',true,'chance',0.30));
    else
      update public.raid_players
        set hp=greatest(0,hp-v_counter_damage),updated_at=now()
        where user_id=v_uid;

      insert into public.raid_battle_events(actor_name,event_type,description,details)
      values (v_boss.boss_name,'boss_attack',
        v_boss.boss_name || ' reagiu imediatamente ao golpe de ' || v_name ||
          ' e causou ' || v_counter_damage || ' de dano.',
        jsonb_build_object('target_id',v_uid,'damage',v_counter_damage,
          'counterattack',true,'class',v_player.class_key));
    end if;
  end if;

  if v_next_hp <= 0 then$replacement$;

  if position(v_old in v_definition) = 0 then
    raise exception 'Could not find raid retaliation insertion anchor.';
  end if;
  v_definition := replace(v_definition, v_old, v_new);

  execute v_definition;

  -- Align the daily boss strike with the Knight's 50% damage reduction.
  select pg_get_functiondef('private.advance_raid_day(date)'::regprocedure)
    into v_definition;
  v_old := 'round(v_damage * 0.55)::integer';
  v_new := 'round(v_damage * 0.50)::integer';
  if position(v_old in v_definition) = 0 then
    raise exception 'Could not find Knight daily counterattack formula.';
  end if;
  execute replace(v_definition, v_old, v_new);
end;
$migration$;
