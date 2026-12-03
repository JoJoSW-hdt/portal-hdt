alter table public.raid_game_state
  add column if not exists rathian_spawned boolean not null default false,
  add column if not exists rathian_hp integer not null default 3000,
  add column if not exists rathian_max_hp integer not null default 3000,
  add column if not exists rathian_defeated_at timestamptz,
  add column if not exists rathalos_damage_multiplier numeric not null default 1,
  add column if not exists next_boss_available_on date;

alter table public.member_exp_transactions
  drop constraint if exists member_exp_transactions_source_type_check;
alter table public.member_exp_transactions
  add constraint member_exp_transactions_source_type_check
  check (source_type = any (array['manual','badge','adjustment','daily_pass','raid']::text[]));

do $migration$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  v_def := pg_get_functiondef('public.raid_perform_action(text,text,integer)'::regprocedure);
  v_old := 'public.raid_perform_action(p_action text, p_element text DEFAULT NULL::text, p_charge_count integer DEFAULT NULL::integer)';
  v_new := 'public.raid_perform_action(p_action text, p_element text DEFAULT NULL::text, p_charge_count integer DEFAULT NULL::integer, p_target text DEFAULT ''rathalos''::text)';
  if position(v_old in v_def)=0 then raise exception 'Raid action function signature not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := '  v_physical_multiplier numeric := 1;';
  v_new := '  v_physical_multiplier numeric := 1;
  v_selected_target_name text;
  v_rathalos_damage_multiplier numeric := 1;';
  if position(v_old in v_def)=0 then raise exception 'Raid action declarations not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := '  if not found then raise exception ''Não há um chefe ativo no momento.''; end if;';
  v_new := '  if not found then raise exception ''Não há um chefe ativo no momento.''; end if;

  if v_state.next_boss_available_on is not null and v_state.next_boss_available_on > v_today then
    raise exception ''A expedição está em descanso. O próximo guardião aparecerá amanhã.'';
  end if;
  if p_target not in (''rathalos'',''rathian'') then
    raise exception ''Escolha um alvo válido.'';
  end if;
  if p_target=''rathian'' and (v_boss.boss_index<>1 or not v_state.rathian_spawned or
      v_state.rathian_hp<=0 or v_state.rathian_defeated_at is not null) then
    raise exception ''A Rathian não está disponível como alvo.'';
  end if;
  v_selected_target_name := case when p_target=''rathian'' then ''Rathian'' else v_boss.boss_name end;
  v_rathalos_damage_multiplier := case when v_boss.boss_index=1
    then coalesce(v_state.rathalos_damage_multiplier,1) else 1 end;';
  if position(v_old in v_def)=0 then raise exception 'Raid active boss validation block not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := '  if v_damage=0 then
    if v_base=0 then raise exception ''Ação inválida para sua classe.''; end if;
    v_damage := round(v_base * v_multiplier * v_weakness * v_physical_multiplier)::integer;
  end if;';
  v_new := '  if v_damage=0 then
    if v_base=0 then raise exception ''Ação inválida para sua classe.''; end if;
    v_damage := round(v_base * v_multiplier * v_weakness * v_physical_multiplier)::integer;
  end if;
  v_description := replace(v_description,v_boss.boss_name,v_selected_target_name);';
  if position(v_old in v_def)=0 then raise exception 'Raid common damage calculation not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := '  update public.raid_boss_progress
    set hp=greatest(0,hp-v_damage)
    where boss_index=v_boss.boss_index
    returning hp into v_next_hp;';
  v_new := '  if p_target=''rathian'' then
    update public.raid_game_state
      set rathian_hp=greatest(0,rathian_hp-v_damage),updated_at=now()
      where id=true returning rathian_hp into v_next_hp;
  else
    update public.raid_boss_progress
      set hp=greatest(0,hp-v_damage)
      where boss_index=v_boss.boss_index
      returning hp into v_next_hp;
  end if;';
  if position(v_old in v_def)=0 then raise exception 'Raid boss HP update not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := '        ''physical_weakness_multiplier'',v_physical_multiplier));';
  v_new := '        ''physical_weakness_multiplier'',v_physical_multiplier,
        ''target'',p_target));';
  if position(v_old in v_def)=0 then raise exception 'Raid event detail block not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := '  -- A living boss immediately retaliates against the hero who just hit it.
  if v_next_hp > 0 then
    v_counter_damage := case v_boss.boss_index
      when 1 then 105 when 2 then 125 when 3 then 145 else 165 end;';
  v_new := '  -- A living Rathalos immediately retaliates, even when the player targeted Rathian.
  if p_target=''rathian'' or v_next_hp > 0 then
    v_counter_damage := case v_boss.boss_index
      when 1 then 105 when 2 then 125 when 3 then 145 else 165 end;
    if v_boss.boss_index=1 then
      v_counter_damage := round(v_counter_damage*v_rathalos_damage_multiplier)::integer;
    end if;';
  if position(v_old in v_def)=0 then raise exception 'Raid counterattack block not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := '  if v_next_hp <= 0 then
    update public.raid_boss_progress set hp=0,defeated_at=now()
      where boss_index=v_boss.boss_index;';
  v_new := '  if p_target=''rathian'' and v_next_hp<=0 then
    update public.raid_game_state
      set rathian_hp=0,rathian_defeated_at=now(),
          rathalos_damage_multiplier=1.5,updated_at=now()
      where id=true and rathian_defeated_at is null;
    if found then
      v_rathalos_damage_multiplier := 1.5;
      insert into public.member_exp_transactions(member_id,amount,source_type,source_key,reason,created_by)
      select distinct e.actor_id,150,''raid'',''raid-2026-rathian'',
        ''Participação na derrota da Rathian na Raid de Natal'',v_uid
      from public.raid_battle_events e
      where e.actor_id is not null
        and e.event_type in (''attack'',''skill'')
        and e.details->>''target''=''rathian''
        and coalesce((e.details->>''damage'')::integer,0)>0
        and not exists (
          select 1 from public.member_exp_transactions x
          where x.member_id=e.actor_id and x.source_type=''raid''
            and x.source_key=''raid-2026-rathian''
        );
      insert into public.raid_battle_events(actor_id,actor_name,event_type,description,details)
      values (v_uid,v_name,''rathian_defeated'',
        ''A Rathian foi derrotada! Todos que causaram dano nela receberam 150 EXP. O Rathalos ficou 1,5x mais forte.'',
        jsonb_build_object(''rathalos_damage_multiplier'',1.5,''exp_reward'',150));
    end if;
  end if;

  if p_target=''rathalos'' and v_boss.boss_index=1 and v_next_hp>0
     and v_next_hp<=round(v_boss.max_hp*0.30)
     and not v_state.rathian_spawned then
    update public.raid_game_state
      set rathian_spawned=true,rathian_hp=3000,rathian_max_hp=3000,updated_at=now()
      where id=true;
    insert into public.raid_battle_events(actor_name,event_type,description,details)
    values (''Expedição'',''rathian_spawned'',
      ''A Rathalos chegou a 30% de HP! Rathian apareceu ao lado dele. Escolham qual dos dois será o próximo alvo.'',
      jsonb_build_object(''rathian_max_hp'',3000,''spawn_threshold_percent'',30));
  end if;

  if p_target=''rathalos'' and v_next_hp <= 0 then
    update public.raid_boss_progress set hp=0,defeated_at=now()
      where boss_index=v_boss.boss_index;';
  if position(v_old in v_def)=0 then raise exception 'Raid boss defeat block not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := '    if v_boss.boss_index < 4 then
      update public.raid_game_state
        set active_boss=v_boss.boss_index+1,group_buff_until=null,updated_at=now()
        where id=true;';
  v_new := '    update public.raid_players
      set hp=max_hp,updated_at=now()
      where user_id in (select user_id from public.raid_registrations);
    if v_boss.boss_index < 4 then
      update public.raid_game_state
        set active_boss=v_boss.boss_index+1,group_buff_until=null,
            group_defense_until=null,physical_weakness_until=null,
            next_boss_available_on=v_today+1,updated_at=now()
        where id=true;';
  if position(v_old in v_def)=0 then raise exception 'Raid next boss transition block not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := '          ''O próximo guardião foi liberado: '' ||';
  v_new := '          ''A equipe derrotou o guardião e todos recuperaram 100% do HP. O próximo guardião aparecerá amanhã: '' ||';
  if position(v_old in v_def)=0 then raise exception 'Raid boss unlock message not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := '      update public.raid_game_state set status=''victory'',updated_at=now() where id=true;';
  v_new := '      update public.raid_game_state set status=''victory'',group_buff_until=null,
        group_defense_until=null,physical_weakness_until=null,updated_at=now() where id=true;';
  if position(v_old in v_def)=0 then raise exception 'Raid final victory update not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  execute 'drop function public.raid_perform_action(text,text,integer)';
  execute v_def;
  revoke all on function public.raid_perform_action(text,text,integer,text) from public, anon;
  grant execute on function public.raid_perform_action(text,text,integer,text) to authenticated, service_role;
end
$migration$;

do $migration$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  v_def := pg_get_functiondef('public.raid_game_state()'::regprocedure);
  v_old := '  v_boss_json jsonb := null;';
  v_new := '  v_boss_json jsonb := null;
  v_rathian_json jsonb := null;';
  if position(v_old in v_def)=0 then raise exception 'Raid state JSON declarations not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := '  if found then
    v_boss_json := jsonb_build_object(
      ''index'',v_boss.boss_index,''name'',v_boss.boss_name,''weaknesses'',v_boss.weaknesses,
      ''hp'',v_boss.hp,''max_hp'',v_boss.max_hp,''defeated'',v_boss.defeated_at is not null,
      ''art_url'',v_boss.art_url
    );
  end if;';
  v_new := '  if found then
    v_boss_json := jsonb_build_object(
      ''index'',v_boss.boss_index,''name'',v_boss.boss_name,''weaknesses'',v_boss.weaknesses,
      ''hp'',v_boss.hp,''max_hp'',v_boss.max_hp,''defeated'',v_boss.defeated_at is not null,
      ''art_url'',v_boss.art_url
    );
  end if;

  if v_state.rathian_spawned and v_state.rathian_hp>0
     and v_state.rathian_defeated_at is null and v_state.active_boss=1 then
    v_rathian_json := jsonb_build_object(
      ''name'',''Rathian'',''hp'',v_state.rathian_hp,''max_hp'',v_state.rathian_max_hp,
      ''art_url'',''/assets/raid/bosses/MH4U_Rathian.png''
    );
  end if;

  if v_state.next_boss_available_on is not null and v_state.next_boss_available_on>v_today then
    v_boss_json := null;
  end if;';
  if position(v_old in v_def)=0 then raise exception 'Raid boss JSON block not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := '    ''boss'',v_boss_json,''player'',v_player_json,''has_character'',v_has_player,';
  v_new := '    ''boss'',v_boss_json,''rathian'',v_rathian_json,
    ''rathian_defeated'',v_state.rathian_defeated_at is not null,
    ''rathalos_damage_multiplier'',v_state.rathalos_damage_multiplier,
    ''resting'',v_state.next_boss_available_on is not null and v_state.next_boss_available_on>v_today,
    ''next_boss_available_on'',v_state.next_boss_available_on,
    ''player'',v_player_json,''has_character'',v_has_player,';
  if position(v_old in v_def)=0 then raise exception 'Raid state JSON return fields not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  execute v_def;
  revoke all on function public.raid_game_state() from public, anon;
  grant execute on function public.raid_game_state() to authenticated, service_role;
end
$migration$;

do $migration$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  v_def := pg_get_functiondef('private.advance_raid_day(date)'::regprocedure);
  v_old := '    if found then
      v_boss_attack := case v_boss.boss_index when 1 then 105 when 2 then 125 when 3 then 145 else 165 end;';
  v_new := '    if found and not exists (
      select 1 from public.raid_game_state
      where id=true and next_boss_available_on=v_day
    ) then
      v_boss_attack := case v_boss.boss_index when 1 then 105 when 2 then 125 when 3 then 145 else 165 end;
      if v_boss.boss_index=1 then
        v_boss_attack := round(v_boss_attack*coalesce(v_state.rathalos_damage_multiplier,1))::integer;
      end if;';
  if position(v_old in v_def)=0 then raise exception 'Raid daily boss attack block not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := '    update public.raid_players
    set actions_used=0,action_date=v_day,guarded_until=null,updated_at=now()';
  v_new := '    update public.raid_game_state
    set next_boss_available_on=null,updated_at=now()
    where id=true and next_boss_available_on<=v_day;

    update public.raid_players
    set actions_used=0,action_date=v_day,guarded_until=null,updated_at=now()';
  if position(v_old in v_def)=0 then raise exception 'Raid daily action reset block not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  execute v_def;
end
$migration$;
