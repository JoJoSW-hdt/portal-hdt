do $migration$
declare
  v_def text;
  v_old text;
begin
  v_def := pg_get_functiondef('public.raid_perform_action(text,text,integer)'::regprocedure);

  v_old := '  elsif p_action = ''light'' and v_player.class_key=''cleric'' then';
  if position(v_old in v_def)=0 then raise exception 'Could not locate Cleric Light skill branch'; end if;
  v_def := replace(v_def,v_old,
    v_old || chr(10) ||
    '    if v_player.actions_used + 2 > v_limit then raise exception ''Luz Sagrada consome 2 ações. Você precisa ter pelo menos 2 ações disponíveis.''; end if;');

  v_old := '  elsif p_action = ''resurrect'' and v_player.class_key=''cleric'' then';
  if position(v_old in v_def)=0 then raise exception 'Could not locate resurrection branch'; end if;
  v_def := replace(v_def,v_old,
    v_old || chr(10) ||
    '    if v_player.actions_used + 3 > v_limit then raise exception ''Ressurreição consome as 3 ações do dia. Você precisa ter todas disponíveis.''; end if;');

  v_old := '    set actions_used=actions_used+1,updated_at=now()'
    || chr(10) || '    where user_id=v_uid;'
    || chr(10) || chr(10) || '  insert into public.raid_battle_events(actor_id,actor_name,event_type,description,details)';
  if position(v_old in v_def)=0 then raise exception 'Could not locate generic damage action cost'; end if;
  v_def := replace(v_def,v_old,
    '    set actions_used=actions_used + case when p_action=''light'' then 2 else 1 end,updated_at=now()'
    || chr(10) || '    where user_id=v_uid;'
    || chr(10) || chr(10) || '  insert into public.raid_battle_events(actor_id,actor_name,event_type,description,details)');

  v_old := '    update public.raid_players set actions_used=actions_used+1,updated_at=now() where user_id=v_uid;'
    || chr(10) || '    return jsonb_build_object(''ok'',true,''message'',''Ressurreição realizada!'');';
  if position(v_old in v_def)=0 then raise exception 'Could not locate resurrection action increment'; end if;
  v_def := replace(v_def,v_old,
    '    update public.raid_players set actions_used=actions_used+3,updated_at=now() where user_id=v_uid;'
    || chr(10) || '    return jsonb_build_object(''ok'',true,''message'',''Ressurreição realizada! Você usou as 3 ações de hoje.'');');

  execute v_def;
end
$migration$;