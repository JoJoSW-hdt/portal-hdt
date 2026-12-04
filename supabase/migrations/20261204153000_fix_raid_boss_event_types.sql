-- Use event types already permitted by the battle log constraint.
do $migration$
declare
  v_def text;
begin
  v_def := pg_get_functiondef('private.resolve_raid_daily_turn(smallint,date,numeric)'::regprocedure);
  v_def := replace(v_def, '''boss_shield''', '''system''');
  v_def := replace(v_def, '''weakness_shift''', '''system''');
  v_def := replace(v_def, '''action_eaten''', '''system''');
  execute v_def;
end;
$migration$;
