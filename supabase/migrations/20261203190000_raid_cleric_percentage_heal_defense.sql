alter table public.raid_game_state
  add column if not exists group_defense_until date;

do $migration$
declare
  v_def text;
  v_old text;
begin
  -- Expose the defensive group buff to the game UI.
  v_def := pg_get_functiondef('public.raid_game_state()'::regprocedure);
  v_old := '''group_buff_active'',v_state.group_buff_until is not null and v_state.group_buff_until>=v_today,';
  if position(v_old in v_def)=0 then raise exception 'Could not locate raid_game_state buff payload'; end if;
  v_def := replace(v_def,v_old,
    '''group_buff_active'',v_state.group_buff_until is not null and v_state.group_buff_until>=v_today,'
    || '''group_defense_active'',v_state.group_defense_until is not null and v_state.group_defense_until>=v_today,');
  execute v_def;

  -- Healing is 25% of each living hero's own maximum HP, not a flat amount.
  v_def := pg_get_functiondef('public.raid_perform_action(text,text,integer)'::regprocedure);
  v_old := 'set hp=least(max_hp,hp+65),updated_at=now()';
  if position(v_old in v_def)=0 then raise exception 'Could not locate group heal update'; end if;
  v_def := replace(v_def,'set hp=least(max_hp,hp+65),updated_at=now()',
    'set hp=least(max_hp,hp+greatest(1,round(max_hp*0.25)::integer)),updated_at=now()');
  v_old := 'v_name || '' usou Cura em Grupo! Os heróis vivos recuperaram até 65 HP.'';
  if position(v_old in v_def)=0 then raise exception 'Could not locate group heal event text'; end if;
  v_def := replace(v_def,v_old,
    'v_name || '' usou Cura em Grupo! Cada herói vivo recuperou 25% do próprio HP máximo.''');
  v_old := 'jsonb_build_object(''healing'',65,''targets'',v_heal)';
  if position(v_old in v_def)=0 then raise exception 'Could not locate group heal event details'; end if;
  v_def := replace(v_def,v_old,
    'jsonb_build_object(''healing_percent'',25,''targets'',v_heal)');
  -- Both group buffs consume all three Cleric actions for the day.
  v_old := '  elsif p_action = ''buff'' and v_player.class_key=''cleric'' then';
  if position(v_old in v_def)=0 then raise exception 'Could not locate damage buff branch'; end if;
  v_def := replace(v_def,v_old,
    '  elsif p_action = ''buff'' and v_player.class_key=''cleric'' then'
    || chr(10) || '    if v_player.actions_used + 3 > v_limit then raise exception ''A Bênção consome as 3 ações do dia. Você precisa ter todas disponíveis.''; end if;');
  v_old := 'update public.raid_players set actions_used=actions_used+1,updated_at=now() where user_id=v_uid;'
    || chr(10) || '    return jsonb_build_object(''ok'',true,''message'',''Bênção ativada para toda a expedição!'');';
  if position(v_old in v_def)=0 then raise exception 'Could not locate damage buff action cost'; end if;
  v_def := replace(v_def,v_old,
    'update public.raid_players set actions_used=actions_used+3,updated_at=now() where user_id=v_uid;'
    || chr(10) || '    return jsonb_build_object(''ok'',true,''message'',''Bênção ativada! Você usou as 3 ações de hoje.'');');

  -- Add a second, independent group buff: 25% less incoming damage until the end of the day.
  v_old := '  elsif p_action = ''resurrect'' and v_player.class_key=''cleric'' then';
  if position(v_old in v_def)=0 then raise exception 'Could not locate resurrection branch'; end if;
  v_def := replace(v_def,v_old,
    '  elsif p_action = ''defense_buff'' and v_player.class_key=''cleric'' then'
    || chr(10) || '    if v_player.actions_used + 3 > v_limit then raise exception ''Proteção Divina consome as 3 ações do dia. Você precisa ter todas disponíveis.''; end if;'
    || chr(10) || '    if v_state.group_defense_until is not null and v_state.group_defense_until >= v_today then raise exception ''A Proteção Divina já está ativa e não acumula.''; end if;'
    || chr(10) || '    update public.raid_game_state set group_defense_until=v_today,updated_at=now() where id=true;'
    || chr(10) || '    insert into public.raid_battle_events(actor_id,actor_name,event_type,description,details)'
    || chr(10) || '      values (v_uid,v_name,''buff'',v_name || '' lançou Proteção Divina! A expedição recebe 25% menos dano até o fim do dia.'','
    || chr(10) || '        jsonb_build_object(''damage_reduction'',0.25,''expires_on'',v_today));'
    || chr(10) || '    update public.raid_players set actions_used=actions_used+3,updated_at=now() where user_id=v_uid;'
    || chr(10) || '    return jsonb_build_object(''ok'',true,''message'',''Proteção Divina ativada! Você usou as 3 ações de hoje.'');'
    || chr(10) || chr(10) || v_old);

  -- Defensive buff also reduces immediate retaliation damage by 25%.
  v_old := '    v_counter_dodged := false;'
    || chr(10) || chr(10) || '    if v_player.class_key = ''hunter'' and random() < 0.30 then';
  if position(v_old in v_def)=0 then raise exception 'Could not locate immediate counterattack block'; end if;
  v_def := replace(v_def,v_old,
    '    v_counter_dodged := false;'
    || chr(10) || '    if exists(select 1 from public.raid_game_state where id=true and group_defense_until >= v_today) then'
    || chr(10) || '      v_counter_damage := greatest(1,round(v_counter_damage*0.75)::integer);'
    || chr(10) || '    end if;'
    || chr(10) || chr(10) || '    if v_player.class_key = ''hunter'' and random() < 0.30 then');
  execute v_def;

  -- Apply the defensive buff to the random daily special attack too, then clear it on the next cycle.
  v_def := pg_get_functiondef('private.advance_raid_day(date)'::regprocedure);
  v_old := '        v_damage := greatest(1,round(v_boss_attack*1.5)::integer);'
    || chr(10) || '        if v_player.class_key=''hunter'' and random()<0.30 then';
  if position(v_old in v_def)=0 then raise exception 'Could not locate daily special attack damage block'; end if;
  v_def := replace(v_def,v_old,
    '        v_damage := greatest(1,round(v_boss_attack*1.5)::integer);'
    || chr(10) || '        if exists(select 1 from public.raid_game_state where id=true and group_defense_until >= v_day) then'
    || chr(10) || '          v_damage := greatest(1,round(v_damage*0.75)::integer);'
    || chr(10) || '        end if;'
    || chr(10) || '        if v_player.class_key=''hunter'' and random()<0.30 then');
  v_old := '        group_buff_until=case when group_buff_until<v_day then null else group_buff_until end,'
    || chr(10) || '        updated_at=now()';
  if position(v_old in v_def)=0 then raise exception 'Could not locate daily buff expiration block'; end if;
  v_def := replace(v_def,v_old,
    '        group_buff_until=case when group_buff_until<v_day then null else group_buff_until end,'
    || chr(10) || '        group_defense_until=case when group_defense_until<v_day then null else group_defense_until end,'
    || chr(10) || '        updated_at=now()');
  execute v_def;
end
$migration$;
