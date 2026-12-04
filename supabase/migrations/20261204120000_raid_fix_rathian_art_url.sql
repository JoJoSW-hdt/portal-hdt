-- Correct the Rathian image URL to the asset committed in public/assets/raid/bosses.
do $migration$
declare
  v_definition text;
  v_old text := '''/assets/raid/bosses/MH4U_Rathian.png''';
  v_new text := '''/assets/raid/bosses/MH4U-Rathian_Render.webp''';
begin
  select pg_get_functiondef('public.raid_game_state()'::regprocedure)
    into v_definition;

  if position(v_old in v_definition) = 0 then
    if position(v_new in v_definition) > 0 then
      return;
    end if;
    raise exception 'Expected Rathian art URL was not found in raid_game_state().';
  end if;

  v_definition := replace(v_definition, v_old, v_new);
  execute v_definition;
end;
$migration$;
