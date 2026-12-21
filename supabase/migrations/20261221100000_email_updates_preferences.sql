-- Member-controlled email updates preference and first-access choice for new registrations.
alter table public.profiles
  add column if not exists email_updates_enabled boolean not null default true,
  add column if not exists email_updates_decided_at timestamptz,
  add column if not exists email_updates_prompt_required boolean not null default false;

-- Existing members see the preference enabled in Meu perfil, but no explicit consent timestamp is fabricated.
update public.profiles
set email_updates_enabled = true,
    email_updates_prompt_required = false
where email_updates_decided_at is null;

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  chosen_username text;
  chosen_name text;
begin
  chosen_username := coalesce(
    nullif(trim(new.raw_user_meta_data->>'username'), ''),
    'aventureiro_' || substr(new.id::text, 1, 8)
  );
  chosen_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
    chosen_username
  );
  insert into public.profiles (
    id, username, display_name, status, role,
    email_updates_enabled, email_updates_prompt_required
  ) values (
    new.id, chosen_username, chosen_name, 'pending', 'member', false, true
  );
  return new;
end;
$function$;

create or replace function public.set_my_email_updates_preference(p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
  if auth.uid() is null then
    raise exception 'Faça login para alterar sua preferência de e-mail.';
  end if;
  update public.profiles
  set email_updates_enabled = coalesce(p_enabled, false),
      email_updates_decided_at = now(),
      email_updates_prompt_required = false,
      updated_at = now()
  where id = auth.uid() and status = 'approved';
  if not found then
    raise exception 'Somente membros aprovados podem alterar essa preferência.';
  end if;
end;
$function$;

revoke all on function public.set_my_email_updates_preference(boolean) from public, anon;
grant execute on function public.set_my_email_updates_preference(boolean) to authenticated;
