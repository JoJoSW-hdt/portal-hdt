create table if not exists public.raid_registrations (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.raid_registrations enable row level security;
revoke all on public.raid_registrations from anon, authenticated;

create or replace function public.raid_registration_count()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer from public.raid_registrations;
$$;

create or replace function public.raid_is_registered()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.raid_registrations
    where user_id = auth.uid()
  );
$$;

create or replace function public.raid_register()
returns integer
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Entre na sua conta para se inscrever na Raid.';
  end if;
  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and status = 'approved'
  ) then
    raise exception 'Apenas membros aprovados podem se inscrever.';
  end if;
  insert into public.raid_registrations(user_id)
  values (auth.uid())
  on conflict (user_id) do nothing;
  return public.raid_registration_count();
end;
$$;

create or replace function public.raid_unregister()
returns integer
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Entre na sua conta para gerenciar sua inscrição.';
  end if;
  delete from public.raid_registrations where user_id = auth.uid();
  return public.raid_registration_count();
end;
$$;

revoke all on function public.raid_registration_count() from public;
revoke all on function public.raid_is_registered() from public;
revoke all on function public.raid_register() from public;
revoke all on function public.raid_unregister() from public;
grant execute on function public.raid_registration_count() to anon, authenticated;
grant execute on function public.raid_is_registered() to authenticated;
grant execute on function public.raid_register() to authenticated;
grant execute on function public.raid_unregister() to authenticated;