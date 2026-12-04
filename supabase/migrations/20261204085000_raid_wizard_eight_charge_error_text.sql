-- Keep the Wizard skill's validation error aligned with the supported 1-8 charge range.
do $migration$
declare
  v_definition text;
  v_old text := 'Escolha carregar a magia entre 1 e 3 vezes.';
  v_new text := 'Escolha uma meta entre 1 e 8 cargas.';
begin
  select pg_get_functiondef('public.raid_perform_action(text,text,integer,text)'::regprocedure)
    into v_definition;

  if position(v_old in v_definition) > 0 then
    v_definition := replace(v_definition, v_old, v_new);
    execute v_definition;
  elsif position(v_new in v_definition) = 0 then
    raise exception 'Expected Wizard charge validation message not found.';
  end if;
end;
$migration$;
