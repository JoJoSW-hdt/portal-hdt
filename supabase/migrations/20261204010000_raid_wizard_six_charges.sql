-- Expand Wizard spell charging to six charges and make damage scale linearly.
-- Every charge adds 1x base damage. The free release concentrates the accumulated
-- damage into one hit (and therefore one immediate boss counterattack).
do $migration$
declare
  v_constraint record;
  v_definition text;
  v_old_action_limit text := $old$if v_player.actions_used >= v_limit then$old$;
  v_new_action_limit text := $new$if v_player.actions_used >= v_limit and p_action <> 'release' then$new$;
  v_old_charge_limit text := $old$if p_charge_count is null or p_charge_count not between 1 and 3 then$old$;
  v_new_charge_limit text := $new$if p_charge_count is null or p_charge_count not between 1 and 6 then$new$;
  v_old_multiplier text := $old$v_multiplier := case v_player.wizard_charge_target when 1 then 1.0 when 2 then 1.5 else 2.0 end;$old$;
  v_new_multiplier text := $new$v_multiplier := v_player.wizard_charge_target::numeric;$new$;
  v_old_start_message text := $old$return jsonb_build_object('ok',true,'message','Canalização iniciada. Sua carga fica guardada entre os dias.');$old$;
  v_new_start_message text := $new$return jsonb_build_object('ok',true,'message','Canalização iniciada. Cada carga consome 1 ação; ao completar a quantidade escolhida, clique em Liberar magia para atacar.');$new$;
  v_old_charge_message text := $old$return jsonb_build_object('ok',true,'message','Carga aumentada. O progresso foi salvo.');$old$;
  v_new_charge_message text := $new$return jsonb_build_object('ok',true,'message','Carga aumentada. O progresso foi salvo; quando completar, clique em Liberar magia para atacar.');$new$;
begin
  -- Replace the old 1..3 table constraint without disturbing unrelated checks.
  for v_constraint in
    select conname
    from pg_constraint
    where conrelid = 'public.raid_players'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%wizard_charge_target%'
  loop
    execute format('alter table public.raid_players drop constraint %I', v_constraint.conname);
  end loop;

  alter table public.raid_players
    add constraint raid_players_wizard_charge_limit_check
    check (
      (wizard_charge_element is null and wizard_charge_target is null and wizard_charge_progress = 0)
      or
      (class_key = 'wizard'
        and wizard_charge_element in ('ice','lightning','fire','earth')
        and wizard_charge_target between 1 and 6
        and wizard_charge_progress between 1 and wizard_charge_target)
    );

  -- Patch the live four-argument action RPC while preserving the existing raid
  -- target selection, damage reactions, and action-cost logic.
  select pg_get_functiondef('public.raid_perform_action(text,text,integer,text)'::regprocedure)
    into v_definition;

  if position(v_old_action_limit in v_definition) = 0
    or position(v_old_charge_limit in v_definition) = 0
    or position(v_old_multiplier in v_definition) = 0
    or position(v_old_start_message in v_definition) = 0
    or position(v_old_charge_message in v_definition) = 0 then
    raise exception 'Could not find all expected Wizard action fragments in raid_perform_action.';
  end if;

  v_definition := replace(v_definition, v_old_action_limit, v_new_action_limit);
  v_definition := replace(v_definition, v_old_charge_limit, v_new_charge_limit);
  v_definition := replace(v_definition, v_old_multiplier, v_new_multiplier);
  v_definition := replace(v_definition, v_old_start_message, v_new_start_message);
  v_definition := replace(v_definition, v_old_charge_message, v_new_charge_message);

  execute v_definition;
end;
$migration$;
