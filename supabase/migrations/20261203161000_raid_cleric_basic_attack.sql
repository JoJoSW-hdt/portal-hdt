-- Cleric's mace should hit harder than the Wizard's unarmed/basic caster attack.
do $migration$
declare
  v_definition text;
  v_old text := 'when ''knight'' then 115 when ''wizard'' then 35 when ''hunter'' then 80 else 25 end;';
  v_new text := 'when ''knight'' then 115 when ''wizard'' then 35 when ''hunter'' then 80 else 60 end;';
begin
  select pg_get_functiondef('public.raid_perform_action(text,text,integer)'::regprocedure)
    into v_definition;
  if position(v_old in v_definition) = 0 then
    raise exception 'Could not locate the expected basic attack damage values; migration aborted.';
  end if;
  execute replace(v_definition, v_old, v_new);
end;
$migration$;
