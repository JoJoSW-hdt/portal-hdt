alter table public.profiles
  add column if not exists featured_badge_ids uuid[];

create or replace function public.update_my_featured_badges(p_badge_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  selected_ids uuid[] := coalesce(p_badge_ids, '{}'::uuid[]);
  selected_count integer;
  owned_count integer;
begin
  if auth.uid() is null then
    raise exception 'Faça login para personalizar suas badges.';
  end if;

  selected_count := cardinality(selected_ids);
  if selected_count > 5 then
    raise exception 'Você pode destacar no máximo 5 badges.';
  end if;

  if selected_count <> (
    select count(distinct badge_id) from unnest(selected_ids) as badge_id
  ) then
    raise exception 'Não é possível selecionar a mesma badge mais de uma vez.';
  end if;

  select count(*)
    into owned_count
  from public.member_badges
  where member_id = auth.uid()
    and badge_id = any(selected_ids);

  if owned_count <> selected_count then
    raise exception 'Você só pode destacar badges que já conquistou.';
  end if;

  update public.profiles
     set featured_badge_ids = selected_ids,
         updated_at = now()
   where id = auth.uid();

  if not found then
    raise exception 'Perfil não encontrado.';
  end if;
end;
$$;

revoke all on function public.update_my_featured_badges(uuid[]) from public;
revoke all on function public.update_my_featured_badges(uuid[]) from anon;
grant execute on function public.update_my_featured_badges(uuid[]) to authenticated;
