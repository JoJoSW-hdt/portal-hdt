-- Expand Wizard spell charging to eight charges.
-- Charge multiplier: 1 charge = 1.2x, then +0.2x per additional charge.
-- Elemental weakness and the active Cleric Blessing remain independent multipliers.
do $migration$
declare
  v_definition text;
  v_old_limit text := $old$p_charge_count not between 1 and 6$old$;
  v_new_limit text := $new$p_charge_count not between 1 and 8$new$;
  v_old_multiplier text := $old$v_multiplier := v_player.wizard_charge_target::numeric;$old$;
  v_new_multiplier text := $new$v_multiplier := 1.0 + (v_player.wizard_charge_target * 0.2);$new$;
begin
  select pg_get_functiondef('public.raid_perform_action(text,text,integer,text)'::regprocedure)
    into v_definition;

  if position(v_old_limit in v_definition) = 0
     or position(v_old_multiplier in v_definition) = 0 then
    raise exception 'Expected Wizard charge validation or multiplier fragment not found in raid_perform_action.';
  end if;

  v_definition := replace(v_definition, v_old_limit, v_new_limit);
  v_definition := replace(v_definition, v_old_multiplier, v_new_multiplier);
  execute v_definition;

  alter table public.raid_players
    drop constraint if exists raid_players_wizard_charge_limit_check;

  alter table public.raid_players
    add constraint raid_players_wizard_charge_limit_check
    check (
      (wizard_charge_element is null and wizard_charge_target is null and wizard_charge_progress = 0)
      or
      (class_key = 'wizard'
        and wizard_charge_element in ('ice','lightning','fire','earth')
        and wizard_charge_target between 1 and 8
        and wizard_charge_progress between 1 and wizard_charge_target)
    );
end;
$migration$;
