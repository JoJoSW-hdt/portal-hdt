-- OpenLF2 mastery: account-bound progression and idempotent match records.
create table if not exists public.openlf2_match_events (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles(id) on delete cascade,
  event_id uuid not null,
  mode text not null check (mode in ('versus','stage','battle','championship','team_championship')),
  difficulty integer not null check (difficulty in (-1,0,1,2)),
  result text not null check (result in ('victory','defeat','draw')),
  duration_seconds integer not null default 0 check (duration_seconds between 0 and 21600),
  characters text[] not null check (cardinality(characters) between 1 and 8),
  stage_level integer not null default 0 check (stage_level between 0 and 50),
  mastery_points integer not null check (mastery_points between 1 and 100),
  created_at timestamptz not null default now(),
  unique (member_id, event_id)
);

create table if not exists public.openlf2_mastery (
  member_id uuid primary key references public.profiles(id) on delete cascade,
  total_points bigint not null default 0 check (total_points >= 0),
  matches_played integer not null default 0 check (matches_played >= 0),
  wins integer not null default 0 check (wins >= 0),
  losses integer not null default 0 check (losses >= 0),
  draws integer not null default 0 check (draws >= 0),
  stage_clears integer not null default 0 check (stage_clears >= 0),
  total_seconds bigint not null default 0 check (total_seconds >= 0),
  character_usage jsonb not null default '{}'::jsonb,
  favorite_character text,
  last_played_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists openlf2_match_events_member_created_idx
  on public.openlf2_match_events(member_id, created_at desc);

alter table public.openlf2_match_events enable row level security;
alter table public.openlf2_mastery enable row level security;

drop policy if exists "Members can read own OpenLF2 match history" on public.openlf2_match_events;
create policy "Members can read own OpenLF2 match history"
  on public.openlf2_match_events for select to authenticated
  using (member_id = (select auth.uid()));

drop policy if exists "Approved profiles can view OpenLF2 mastery" on public.openlf2_mastery;
create policy "Approved profiles can view OpenLF2 mastery"
  on public.openlf2_mastery for select to authenticated
  using (
    member_id = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = openlf2_mastery.member_id and p.status = 'approved'
    )
  );

revoke all on public.openlf2_match_events from anon, authenticated;
revoke all on public.openlf2_mastery from anon, authenticated;
grant select on public.openlf2_match_events, public.openlf2_mastery to authenticated;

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
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_member_id uuid := auth.uid();
  v_points integer;
  v_inserted_id uuid;
  v_usage jsonb;
  v_character text;
  v_favorite text;
  v_result jsonb;
begin
  if v_member_id is null then raise exception 'Faça login no portal para registrar sua Maestria.'; end if;
  if not exists (
    select 1 from public.profiles
    where id = v_member_id and status = 'approved'
  ) then raise exception 'Somente membros aprovados podem registrar Maestria.'; end if;
  if p_event_id is null then raise exception 'Identificador da partida inválido.'; end if;
  if p_mode not in ('versus','stage','battle','championship','team_championship') then
    raise exception 'Modo de jogo inválido.';
  end if;
  if p_difficulty not in (-1,0,1,2) then raise exception 'Dificuldade inválida.'; end if;
  if p_result not in ('victory','defeat','draw') then raise exception 'Resultado inválido.'; end if;
  if p_duration_seconds is null or p_duration_seconds < 0 or p_duration_seconds > 21600 then
    raise exception 'Duração da partida inválida.';
  end if;
  if p_stage_level is null or p_stage_level < 0 or p_stage_level > 50 then
    raise exception 'Fase inválida.';
  end if;
  if p_characters is null or cardinality(p_characters) < 1 or cardinality(p_characters) > 8 then
    raise exception 'Elenco de personagens inválido.';
  end if;
  foreach v_character in array p_characters loop
    if v_character not in ('1','2','4','5','6','7','8','9','10','11','30','31','32','33','34','35','36','37','38','39','50','51','52') then
      raise exception 'Personagem não reconhecido pelo OpenLF2.';
    end if;
  end loop;

  v_points := 10;
  if p_result = 'victory' then v_points := v_points + 15;
  elsif p_result = 'draw' then v_points := v_points + 5;
  end if;
  if p_mode = 'stage' and p_result = 'victory' then v_points := v_points + 15; end if;

  insert into public.openlf2_match_events (
    member_id, event_id, mode, difficulty, result, duration_seconds, characters, stage_level, mastery_points
  ) values (
    v_member_id, p_event_id, p_mode, p_difficulty, p_result, p_duration_seconds, p_characters, p_stage_level, v_points
  )
  on conflict (member_id, event_id) do nothing
  returning id into v_inserted_id;

  if v_inserted_id is null then
    select to_jsonb(m) into v_result from public.openlf2_mastery m where m.member_id = v_member_id;
    return coalesce(v_result, '{}'::jsonb);
  end if;

  insert into public.openlf2_mastery(member_id) values (v_member_id)
  on conflict (member_id) do nothing;

  select character_usage into v_usage
  from public.openlf2_mastery where member_id = v_member_id for update;

  foreach v_character in array p_characters loop
    v_usage := jsonb_set(
      v_usage,
      array[v_character],
      to_jsonb(coalesce((v_usage ->> v_character)::integer, 0) + 1),
      true
    );
  end loop;

  select key into v_favorite
  from jsonb_each_text(v_usage)
  order by value::integer desc, key asc
  limit 1;

  update public.openlf2_mastery
  set total_points = total_points + v_points,
      matches_played = matches_played + 1,
      wins = wins + case when p_result = 'victory' then 1 else 0 end,
      losses = losses + case when p_result = 'defeat' then 1 else 0 end,
      draws = draws + case when p_result = 'draw' then 1 else 0 end,
      stage_clears = stage_clears + case when p_mode = 'stage' and p_result = 'victory' then 1 else 0 end,
      total_seconds = total_seconds + p_duration_seconds,
      character_usage = v_usage,
      favorite_character = v_favorite,
      last_played_at = now(),
      updated_at = now()
  where member_id = v_member_id
  returning to_jsonb(openlf2_mastery.*) into v_result;

  return v_result;
end;
$$;

revoke all on function public.record_openlf2_match(uuid,text,integer,text,integer,text[],integer) from public, anon;
grant execute on function public.record_openlf2_match(uuid,text,integer,text,integer,text[],integer) to authenticated;
