-- Remove the abandoned OpenLF2 portal integration and its account-bound progression data.
drop function if exists public.record_openlf2_match(uuid,text,integer,text,integer,text[],integer);
drop function if exists private.record_openlf2_match(uuid,text,integer,text,integer,text[],integer);
drop table if exists public.openlf2_match_events;
drop table if exists public.openlf2_mastery;