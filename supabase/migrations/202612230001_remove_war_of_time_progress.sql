-- Remove the retired War Of Time game save system.
drop function if exists public.war_of_time_award_xp(integer);
drop table if exists public.war_of_time_progress cascade;
