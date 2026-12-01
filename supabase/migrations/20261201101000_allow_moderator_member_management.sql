-- Moderators can handle day-to-day member moderation, while Founder-only role assignment remains protected.
create or replace function public.founder_revoke_member_access(p_member_id uuid)
returns void language plpgsql security definer
set search_path = pg_catalog, public
as $function$
declare v_old_status text; v_target_role text; v_actor_role text;
begin
  select role into v_actor_role from public.profiles
  where id = auth.uid() and status = 'approved' and role in ('founder','moderator');
  if not found then raise exception 'Somente Founder e Moderador podem revogar o acesso de membros.'; end if;
  if p_member_id = auth.uid() then raise exception 'Você não pode revogar seu próprio acesso.'; end if;

  select status, role into v_old_status, v_target_role
  from public.profiles where id = p_member_id for update;
  if not found then raise exception 'Membro não encontrado.'; end if;
  if v_target_role = 'founder' then raise exception 'O acesso do Founder é protegido.'; end if;
  if v_target_role = 'moderator' and v_actor_role <> 'founder' then
    raise exception 'Somente o Founder pode revogar o acesso de outro Moderador.';
  end if;
  if v_old_status = 'suspended' then raise exception 'Este acesso já está revogado.'; end if;
  if v_old_status <> 'approved' then raise exception 'Somente membros aprovados podem ter o acesso revogado por esta ação.'; end if;

  update public.profiles set status = 'suspended', updated_at = now() where id = p_member_id;
  insert into public.member_admin_audit(member_id, actor_id, action, old_value, new_value)
  values (p_member_id, auth.uid(), 'access_revoked', v_old_status, 'suspended');
end;
$function$;

create or replace function public.founder_set_member_rank(p_member_id uuid, p_rank_id uuid)
returns void language plpgsql security definer
set search_path = pg_catalog, public
as $function$
declare v_old uuid; v_new_name text; v_old_name text; v_actor_role text; v_target_role text;
begin
  select role into v_actor_role from public.profiles
  where id = auth.uid() and status = 'approved' and role in ('founder','moderator');
  if not found then raise exception 'Somente Founder e Moderador podem atribuir patentes.'; end if;

  select community_rank_id, role into v_old, v_target_role
  from public.profiles where id = p_member_id and status = 'approved' for update;
  if not found then raise exception 'Membro aprovado não encontrado.'; end if;
  if v_target_role = 'founder' and v_actor_role <> 'founder' then
    raise exception 'Somente o Founder pode alterar a patente do próprio Founder.';
  end if;
  if p_rank_id is not null and not exists (select 1 from public.community_ranks where id = p_rank_id) then
    raise exception 'Patente não encontrada.';
  end if;

  if v_old is distinct from p_rank_id then
    select name into v_old_name from public.community_ranks where id = v_old;
    select name into v_new_name from public.community_ranks where id = p_rank_id;
    update public.profiles set community_rank_id = p_rank_id, updated_at = now() where id = p_member_id;
    insert into public.member_admin_audit(member_id, actor_id, action, old_value, new_value)
    values (p_member_id, auth.uid(), 'rank_changed', coalesce(v_old_name,'Sem patente'), coalesce(v_new_name,'Sem patente'));
  end if;
end;
$function$;

revoke all on function public.founder_revoke_member_access(uuid) from public, anon;
grant execute on function public.founder_revoke_member_access(uuid) to authenticated;
revoke all on function public.founder_set_member_rank(uuid, uuid) from public, anon;
grant execute on function public.founder_set_member_rank(uuid, uuid) to authenticated;
