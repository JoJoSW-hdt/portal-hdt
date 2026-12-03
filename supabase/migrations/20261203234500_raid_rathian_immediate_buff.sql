do $migration$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  v_def := pg_get_functiondef('public.raid_perform_action(text,text,integer,text)'::regprocedure);
  v_old := '  -- A living Rathalos immediately retaliates, even when the player targeted Rathian.';
  v_new := '  if p_target=''rathian'' and v_next_hp<=0 then
    v_rathalos_damage_multiplier := 1.5;
  end if;

  -- A living Rathalos immediately retaliates, even when the player targeted Rathian.';
  if position(v_old in v_def)=0 then raise exception 'Raid immediate retaliation insertion point not found.'; end if;
  v_def := replace(v_def,v_old,v_new);
  execute v_def;
end
$migration$;