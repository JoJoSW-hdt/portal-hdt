create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

alter function public.record_openlf2_match(uuid,text,integer,text,integer,text[],integer)
  set schema private;

create or replace function public.record_openlf2_match(
  p_event_id uuid,
  p_mode text,
  p_difficulty integer,
  p_result text,
  p_duration_seconds integer,
  p_characters text[],
  p_stage_level integer default 0
)
returns jsonb
language sql
security invoker
set search_path = public, private
as $$
  select private.record_openlf2_match(
    p_event_id, p_mode, p_difficulty, p_result, p_duration_seconds, p_characters, p_stage_level
  );
$$;

revoke all on function public.record_openlf2_match(uuid,text,integer,text,integer,text[],integer) from public, anon;
grant execute on function public.record_openlf2_match(uuid,text,integer,text,integer,text[],integer) to authenticated;
