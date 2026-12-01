create or replace function public.founder_update_member_role(p_member_id uuid, p_role text)
returns void language plpgsql security definer
set search_path = pg_catalog, public
as $function$
declare v_old text;
begin
  if not exists (
    select 1 from public.profiles
    where id = auth.uid() and status = 'approved' and role = 'founder'
  ) then raise exception 'Somente o Fundador pode alterar cargos administrativos.'; end if;
  if p_member_id = auth.uid() then raise exception 'Não é possível alterar o próprio cargo de Fundador.'; end if;
  if p_role not in ('moderator', 'member') then
    raise exception 'Cargo inválido. O único cargo administrativo disponível é Moderador.';
  end if;

  select role into v_old
  from public.profiles
  where id = p_member_id and status = 'approved'
  for update;
  if not found then raise exception 'Membro aprovado não encontrado.'; end if;
  if v_old = 'founder' then raise exception 'O cargo de outro Founder não pode ser alterado por esta ação.'; end if;

  if v_old is distinct from p_role then
    update public.profiles set role = p_role, updated_at = now() where id = p_member_id;
    insert into public.member_admin_audit(member_id, actor_id, action, old_value, new_value)
    values (p_member_id, auth.uid(), 'role_changed', v_old, p_role);
  end if;
end;
$function$;

revoke all on function public.founder_update_member_role(uuid, text) from public, anon;
grant execute on function public.founder_update_member_role(uuid, text) to authenticated;
