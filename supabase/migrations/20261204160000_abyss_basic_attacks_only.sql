-- Abyss's 500 HP barrier is broken exclusively by basic attacks.
do $migration$
declare
  v_def text;
  v_old text := 'if p_action in (''attack'',''heavy'',''precision'') then';
  v_new text := 'if p_action=''attack'' then';
begin
  v_def := pg_get_functiondef('private.apply_raid_boss_damage(smallint,text,text,integer)'::regprocedure);
  if position(v_old in v_def)=0 then
    if position(v_new in v_def)>0 then return; end if;
    raise exception 'Não foi possível localizar a regra de quebra do escudo de Abyss.';
  end if;
  v_def := replace(v_def,v_old,v_new);
  execute v_def;
end;
$migration$;
