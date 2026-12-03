-- Wizard spell release resolves the charged spell without consuming an extra daily action.
-- Each charge still costs one action; release is free so a 3-charge spell leaves one action
-- available for a basic attack or potion within the Wizard's four-action daily budget.
do $migration$
declare
  v_definition text;
  v_old text := $old$set actions_used=actions_used + case when p_action='light' then 2 else 1 end,updated_at=now()$old$;
  v_new text := $new$set actions_used=actions_used + case
      when p_action='light' then 2
      when p_action='release' then 0
      else 1
    end,updated_at=now()$new$;
begin
  select pg_get_functiondef('public.raid_perform_action(text,text,integer)'::regprocedure)
    into v_definition;
  if position(v_old in v_definition)=0 then
    raise exception 'Could not find the action-cost expression in raid_perform_action.';
  end if;
  execute replace(v_definition,v_old,v_new);
end;
$migration$;
