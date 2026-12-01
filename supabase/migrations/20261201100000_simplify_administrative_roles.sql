-- Simplify administrative roles: Founder + one full Moderator role.
-- Keep community ranks (patentes) independent from administrative roles.

update public.profiles
set role = 'moderator', updated_at = now()
where role in ('staff', 'admin', 'organizer');

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('founder', 'moderator', 'member'));

update public.portal_roles
set display_name = 'Moderador',
    permissions = '{"approve_members":true,"grant_badges":true,"grant_exp":true,"publish_news":true}'::jsonb,
    updated_at = now()
where role_key = 'staff';

create or replace function public.has_portal_permission(p_permission text)
returns boolean language sql stable security definer
set search_path = pg_catalog, public
as $function$
  select p_permission in ('approve_members', 'grant_badges', 'grant_exp', 'publish_news')
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.status = 'approved'
        and p.role in ('founder', 'moderator')
    );
$function$;

create or replace function public.can_manage_events()
returns boolean language sql stable security definer
set search_path = pg_catalog, public
as $function$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.status = 'approved'
      and p.role in ('founder', 'moderator')
  );
$function$;

create or replace function public.can_manage_members()
returns boolean language sql stable security definer
set search_path = pg_catalog, public
as $function$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.status = 'approved'
      and p.role in ('founder', 'moderator')
  );
$function$;

create or replace function public.can_moderate_community()
returns boolean language sql stable security definer
set search_path = pg_catalog, public
as $function$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.status = 'approved'
      and p.role in ('founder', 'moderator')
  );
$function$;

create or replace function public.admin_update_member(
  p_member_id uuid, p_status text default null, p_role text default null
)
returns void language plpgsql security definer
set search_path = pg_catalog, public
as $function$
declare v_target_status text; v_target_role text;
begin
  if p_status is null and p_role is null then
    raise exception 'Nenhuma alteração foi informada.';
  end if;
  if p_status is not null and p_role is not null then
    raise exception 'Aprove/recuse o cadastro e altere o cargo em ações separadas.';
  end if;

  if p_status is not null then
    if not public.has_portal_permission('approve_members') then
      raise exception 'Você não tem permissão para administrar membros.';
    end if;
    if p_status not in ('approved', 'rejected') then
      raise exception 'Esta ação só pode aprovar ou recusar cadastros pendentes.';
    end if;
    select status, role into v_target_status, v_target_role
    from public.profiles where id = p_member_id for update;
    if not found then raise exception 'Membro não encontrado.'; end if;
    if v_target_role = 'founder' then raise exception 'A conta Founder não pode ser alterada por este fluxo.'; end if;
    if v_target_status <> 'pending' then raise exception 'Somente cadastros pendentes podem ser aprovados ou recusados.'; end if;
    update public.profiles set status = p_status, updated_at = now() where id = p_member_id;
    return;
  end if;

  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'founder' and status = 'approved'
  ) then raise exception 'Somente o Fundador pode alterar cargos administrativos.'; end if;
  if p_role not in ('moderator', 'member') then raise exception 'Cargo inválido.'; end if;
  if p_member_id = auth.uid() then raise exception 'Você não pode alterar seu próprio cargo.'; end if;

  select status, role into v_target_status, v_target_role
  from public.profiles where id = p_member_id for update;
  if not found then raise exception 'Membro não encontrado.'; end if;
  if v_target_status <> 'approved' then raise exception 'Somente membros aprovados podem receber alteração de cargo.'; end if;
  if v_target_role = 'founder' then raise exception 'O cargo Founder é protegido.'; end if;

  if v_target_role is distinct from p_role then
    update public.profiles set role = p_role, updated_at = now() where id = p_member_id;
    insert into public.member_admin_audit(member_id, actor_id, action, old_value, new_value)
    values (p_member_id, auth.uid(), 'role_changed', v_target_role, p_role);
  end if;
end;
$function$;

revoke all on function public.has_portal_permission(text) from public, anon;
grant execute on function public.has_portal_permission(text) to authenticated;
revoke all on function public.can_manage_events() from public, anon;
grant execute on function public.can_manage_events() to authenticated;
revoke all on function public.can_manage_members() from public, anon;
grant execute on function public.can_manage_members() to authenticated;
revoke all on function public.can_moderate_community() from public, anon;
grant execute on function public.can_moderate_community() to authenticated;
revoke all on function public.admin_update_member(uuid, text, text) from public, anon;
grant execute on function public.admin_update_member(uuid, text, text) to authenticated;
