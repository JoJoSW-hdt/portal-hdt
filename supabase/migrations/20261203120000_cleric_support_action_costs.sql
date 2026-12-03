do $migration$
declare
  v_definition text;
begin
  v_definition := pg_get_functiondef('public.raid_perform_action(text,text,integer)'::regprocedure);
  v_definition := replace(v_definition,
    'update public.raid_players set actions_used=actions_used+1,updated_at=now() where user_id=v_uid;',
    'update public.raid_players set actions_used=actions_used+2,updated_at=now() where user_id=v_uid;');
  v_definition := replace(v_definition,
    'if v_player.actions_used + 3 > v_limit then raise exception ''A Bênção consome as 3 ações do dia. Você precisa ter todas disponíveis.''; end if;',
    'if v_player.actions_used + 1 > v_limit then raise exception ''A Bênção consome 1 ação. Você precisa ter 1 ação disponível.''; end if;');
  v_definition := replace(v_definition,
    'update public.raid_players set actions_used=actions_used+3,updated_at=now() where user_id=v_uid;',
    'update public.raid_players set actions_used=actions_used+1,updated_at=now() where user_id=v_uid;');
  v_definition := replace(v_definition,
    'return jsonb_build_object(''ok'',true,''message'',''Bênção ativada! Você usou as 3 ações de hoje.'');',
    'return jsonb_build_object(''ok'',true,''message'',''Bênção ativada! Custo: 1 ação.'');');
  v_definition := replace(v_definition,
    'if v_player.actions_used + 3 > v_limit then raise exception ''Proteção Divina consome as 3 ações do dia. Você precisa ter todas disponíveis.''; end if;',
    'if v_player.actions_used + 1 > v_limit then raise exception ''Proteção Divina consome 1 ação. Você precisa ter 1 ação disponível.''; end if;');
  v_definition := replace(v_definition,
    'return jsonb_build_object(''ok'',true,''message'',''Proteção Divina ativada! Você usou as 3 ações de hoje.'');',
    'return jsonb_build_object(''ok'',true,''message'',''Proteção Divina ativada! Custo: 1 ação.'');');
  if position('actions_used=actions_used+2' in v_definition)=0
     or position('A Bênção consome 1 ação' in v_definition)=0
     or position('Proteção Divina consome 1 ação' in v_definition)=0
     or position('actions_used=actions_used+1' in v_definition)=0 then
    raise exception 'Não foi possível aplicar todas as alterações de custo; nenhuma alteração foi executada.';
  end if;
  execute v_definition;
end
$migration$;

-- Keep Resurrection at 3 actions after reducing the other Cleric support costs.
do $migration$
declare
  v_definition text;
begin
  v_definition := pg_get_functiondef('public.raid_perform_action(text,text,integer)'::regprocedure);
  v_definition := replace(v_definition,
    'jsonb_build_object(''targets'',v_heal,''revive_percent'',40));' || chr(10) ||
    '    update public.raid_players set actions_used=actions_used+1,updated_at=now() where user_id=v_uid;',
    'jsonb_build_object(''targets'',v_heal,''revive_percent'',40));' || chr(10) ||
    '    update public.raid_players set actions_used=actions_used+3,updated_at=now() where user_id=v_uid;');
  if position('jsonb_build_object(''targets'',v_heal,''revive_percent'',40));' || chr(10) ||
     '    update public.raid_players set actions_used=actions_used+3' in v_definition)=0 then
    raise exception 'Não foi possível restaurar o custo de 3 ações da Ressurreição.';
  end if;
  execute v_definition;
end
$migration$;
