do $migration$
declare
  v_action text;
  v_daily text;
  v_start integer;
  v_end integer;
begin
  -- Immediate retaliation: at most two per Wizard per São Paulo day,
  -- and a 30% Knight interception roll for every eligible hit.
  v_action := pg_get_functiondef('public.raid_perform_action(text,text,integer)'::regprocedure);
  v_action := replace(v_action,
    '  v_counter_dodged boolean := false;',
    '  v_counter_dodged boolean := false;' || chr(10) ||
    '  v_guard_uid uuid;' || chr(10) ||
    '  v_guard_name text;' || chr(10) ||
    '  v_target_uid uuid;' || chr(10) ||
    '  v_target_name text;' || chr(10) ||
    '  v_intercepted boolean := false;' || chr(10) ||
    '  v_wizard_counter_count integer := 0;');

  v_start := position('  -- A living boss immediately retaliates against the hero who just hit it.' in v_action);
  v_end := position('  if v_next_hp <= 0 then' in v_action);
  if v_start=0 or v_end=0 or v_end<=v_start then
    raise exception 'Não foi possível localizar o bloco de contra-ataque imediato.';
  end if;

  v_action := substring(v_action from 1 for v_start-1) ||
$immediate$
  -- A living boss immediately retaliates against the hero who just hit it.
  if v_next_hp > 0 then
    v_counter_damage := case v_boss.boss_index
      when 1 then 105 when 2 then 125 when 3 then 145 else 165 end;
    v_counter_dodged := false;
    v_intercepted := false;
    v_target_uid := v_uid;
    v_target_name := v_name;

    if exists(select 1 from public.raid_game_state where id=true and group_defense_until >= v_today) then
      v_counter_damage := greatest(1,round(v_counter_damage*0.75)::integer);
    end if;

    -- Wizards can receive at most two immediate boss counterattacks per day.
    if v_player.class_key='wizard' then
      select count(*)::integer into v_wizard_counter_count
      from public.raid_battle_events
      where event_type='boss_attack'
        and details->>'counterattack'='true'
        and details->>'target_id'=v_uid::text
        and created_at >= (v_today::timestamp at time zone 'America/Sao_Paulo');
    end if;

    if v_player.class_key='wizard' and v_wizard_counter_count >= 2 then
      insert into public.raid_battle_events(actor_name,event_type,description,details)
      values (v_boss.boss_name,'system',
        v_boss.boss_name || ' tentou reagir ao golpe de ' || v_name ||
        ', mas o Bruxo já atingiu o limite de 2 contra-ataques recebidos hoje.',
        jsonb_build_object('target_id',v_uid,'counterattack_limited',true,'daily_limit',2));
    else
      if v_player.class_key='hunter' and random() < 0.30 then
        v_counter_dodged := true;
      elsif v_player.class_key <> 'knight' then
        -- A living Knight may intercept an ally's hit with a 30% chance.
        select rp.user_id,p.display_name
          into v_guard_uid,v_guard_name
        from public.raid_players rp
        join public.raid_registrations rr on rr.user_id=rp.user_id
        join public.profiles p on p.id=rp.user_id
        where p.status='approved' and rp.hp>0
          and rp.class_key='knight' and rp.user_id<>v_uid
        order by random()
        limit 1;

        if found and random() < 0.30 then
          v_intercepted := true;
          v_target_uid := v_guard_uid;
          v_target_name := v_guard_name;
          v_counter_damage := greatest(1,round(v_counter_damage*0.50)::integer);
        end if;
      else
        -- The Knight's own passive also halves damage when he is the target.
        v_counter_damage := greatest(1,round(v_counter_damage*0.50)::integer);
      end if;

      if v_counter_dodged then
        insert into public.raid_battle_events(actor_id,actor_name,event_type,description,details)
        values (v_uid,v_name,'dodge',
          v_name || ' esquivou do contra-ataque imediato de ' || v_boss.boss_name || '!',
          jsonb_build_object('boss',v_boss.boss_name,'counterattack',true,'chance',0.30));
      else
        update public.raid_players
          set hp=greatest(0,hp-v_counter_damage),updated_at=now()
          where user_id=v_target_uid;

        if v_intercepted then
          insert into public.raid_battle_events(actor_name,event_type,description,details)
          values (v_boss.boss_name,'boss_attack',
            v_boss.boss_name || ' reagiu ao golpe de ' || v_name || ', mas ' ||
              v_target_name || ' (Cavaleiro) interceptou o ataque e recebeu ' ||
              v_counter_damage || ' de dano no lugar do aliado!',
            jsonb_build_object('target_id',v_target_uid,'intended_target_id',v_uid,
              'damage',v_counter_damage,'counterattack',true,'intercepted',true,
              'interceptor_class','knight','intercept_chance',0.30));
        else
          insert into public.raid_battle_events(actor_name,event_type,description,details)
          values (v_boss.boss_name,'boss_attack',
            v_boss.boss_name || ' reagiu imediatamente ao golpe de ' || v_name ||
              ' e causou ' || v_counter_damage || ' de dano.',
            jsonb_build_object('target_id',v_uid,'damage',v_counter_damage,
              'counterattack',true,'class',v_player.class_key));
        end if;
      end if;
    end if;
  end if;

$immediate$ ||
  substring(v_action from v_end);
  execute v_action;

  -- Daily special boss attacks can also be intercepted by a Knight.
  v_daily := pg_get_functiondef('private.advance_raid_day(date)'::regprocedure);
  v_daily := replace(v_daily,
    '  v_revived integer;' ,
    '  v_revived integer;' || chr(10) ||
    '  v_guard record;' || chr(10) ||
    '  v_original_target uuid;' || chr(10) ||
    '  v_original_name text;' ||
    '  v_intercepted boolean := false;');

  v_start := position('      if found then' || chr(10) || '        v_dodged := false;' in v_daily);
  v_end := position('      else' || chr(10) ||
    '        insert into public.raid_battle_events(actor_name,event_type,description,details)' || chr(10) ||
    '        values (v_boss.boss_name,' in v_daily);
  if v_start=0 or v_end=0 or v_end<=v_start then
    raise exception 'Não foi possível localizar o bloco do golpe especial diário.';
  end if;

  v_daily := substring(v_daily from 1 for v_start-1) ||
$daily$
      if found then
        v_dodged := false;
        v_intercepted := false;
        v_original_target := v_player.user_id;
        v_original_name := v_player.display_name;
        v_damage := greatest(1,round(v_boss_attack*1.5)::integer);
        if exists(select 1 from public.raid_game_state where id=true and group_defense_until >= v_day) then
          v_damage := greatest(1,round(v_damage*0.75)::integer);
        end if;

        -- A Knight has a 30% chance to take the special hit for another hero.
        if v_player.class_key <> 'knight' then
          select rp.user_id,rp.class_key,rp.hp,rp.max_hp,rp.guarded_until,p.display_name
            into v_guard
          from public.raid_players rp
          join public.raid_registrations rr on rr.user_id=rp.user_id
          join public.profiles p on p.id=rp.user_id
          where p.status='approved' and rp.hp>0
            and rp.class_key='knight' and rp.user_id<>v_player.user_id
          order by random()
          limit 1;

          if found and random()<0.30 then
            v_player := v_guard;
            v_intercepted := true;
          end if;
        end if;

        if v_player.class_key='hunter' and random()<0.30 then
          v_dodged := true;
          v_damage := 0;
        elsif v_player.class_key='knight' then
          if v_intercepted then
            v_damage := greatest(1,round(v_damage*0.50)::integer);
          elsif v_player.guarded_until=v_day-1 then
            v_damage := greatest(1,round(v_damage*0.30)::integer);
          else
            v_damage := greatest(1,round(v_damage*0.50)::integer);
          end if;
        end if;

        if v_dodged then
          insert into public.raid_battle_events(actor_id,actor_name,event_type,description,details)
          values (v_player.user_id,v_player.display_name,'dodge',
            v_player.display_name || ' esquivou do golpe especial de ' || v_boss.boss_name || '!',
            jsonb_build_object('boss',v_boss.boss_name,'cycle_date',v_day,'special_attack',true));
        else
          if v_intercepted then
            insert into public.raid_battle_events(actor_name,event_type,description,details)
            values (v_boss.boss_name,'boss_attack',
              v_boss.boss_name || ' escolheu ' || v_original_name ||
              ', mas ' || v_player.display_name || ' (Cavaleiro) interceptou o GOLPE ESPECIAL e recebeu ' ||
              v_damage || ' de dano no lugar do aliado!',
              jsonb_build_object('target_id',v_player.user_id,'intended_target_id',v_original_target,
                'damage',v_damage,'cycle_date',v_day,'special_attack',true,
                'intercepted',true,'interceptor_class','knight','intercept_chance',0.30,
                'base_damage',v_boss_attack));
          else
            insert into public.raid_battle_events(actor_name,event_type,description,details)
            values (v_boss.boss_name,'boss_attack',
              v_boss.boss_name || ' escolheu ' || v_player.display_name ||
              ' aleatoriamente e lançou um GOLPE ESPECIAL, causando ' || v_damage || ' de dano!',
              jsonb_build_object('target_id',v_player.user_id,'damage',v_damage,
                'cycle_date',v_day,'special_attack',true,'base_damage',v_boss_attack));
          end if;
          update public.raid_players set hp=greatest(0,hp-v_damage),updated_at=now()
          where user_id=v_player.user_id;
        end if;
$daily$ ||
  substring(v_daily from v_end);
  execute v_daily;
end
$migration$;