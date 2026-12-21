-- War Of Time: persistent player progression
create table if not exists public.war_of_time_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  total_xp integer not null default 0 check (total_xp >= 0),
  xp_today integer not null default 0 check (xp_today between 0 and 100),
  xp_day date not null default (timezone('utc', now())::date),
  unlocked_characters text[] not null default array['noah']::text[],
  highest_stage integer not null default 1 check (highest_stage >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.war_of_time_progress enable row level security;
drop policy if exists "Players read own War Of Time save" on public.war_of_time_progress;
create policy "Players read own War Of Time save"
on public.war_of_time_progress for select to authenticated
using ((select auth.uid()) = user_id);

revoke all on public.war_of_time_progress from anon, authenticated;
grant select on public.war_of_time_progress to authenticated;

create or replace function public.war_of_time_award_xp(p_amount integer default 25)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user uuid := auth.uid();
  v_progress public.war_of_time_progress%rowtype;
  v_today date := timezone('utc', now())::date;
  v_award integer;
begin
  if v_user is null then raise exception 'Entre na sua conta para salvar seu progresso.'; end if;
  if not exists (select 1 from public.profiles where id = v_user and status = 'approved') then
    raise exception 'Apenas membros aprovados podem salvar o progresso.';
  end if;
  if p_amount is distinct from 25 then raise exception 'Recompensa de jogo inválida.'; end if;

  insert into public.war_of_time_progress(user_id)
  values (v_user)
  on conflict (user_id) do nothing;

  select * into v_progress
  from public.war_of_time_progress
  where user_id = v_user
  for update;

  if v_progress.xp_day <> v_today then
    update public.war_of_time_progress
      set xp_day = v_today, xp_today = 0
    where user_id = v_user
    returning * into v_progress;
  end if;

  v_award := least(25, 100 - v_progress.xp_today);
  if v_award > 0 then
    update public.war_of_time_progress
      set total_xp = total_xp + v_award,
          xp_today = xp_today + v_award,
          updated_at = now()
      where user_id = v_user
      returning * into v_progress;
  end if;

  return jsonb_build_object(
    'total_xp', v_progress.total_xp,
    'xp_today', v_progress.xp_today,
    'unlocked_characters', to_jsonb(v_progress.unlocked_characters),
    'highest_stage', v_progress.highest_stage
  );
end;
$$;

revoke all on function public.war_of_time_award_xp(integer) from public, anon;
grant execute on function public.war_of_time_award_xp(integer) to authenticated;
