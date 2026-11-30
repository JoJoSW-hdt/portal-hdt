create or replace function public.admin_save_daily_battle_pass(p_pass_id uuid,p_title text,p_description text,p_starts_on date,p_ends_on date,p_daily_exp integer[],p_final_badge_id uuid,p_is_active boolean)
returns uuid language plpgsql security definer set search_path to 'pg_catalog','public' as $function$
declare v_id uuid;
begin
 if not exists(select 1 from public.profiles where id=auth.uid() and status='approved' and role='founder') then raise exception 'Somente o Fundador pode configurar o Passe de Presença.'; end if;
 if p_title is null or char_length(trim(p_title)) not between 2 and 70 then raise exception 'O título deve ter entre 2 e 70 caracteres.'; end if;
 if p_starts_on is null or p_ends_on is null or p_ends_on<p_starts_on then raise exception 'Período de ativação inválido.'; end if;
 if p_daily_exp is null or cardinality(p_daily_exp)<>6 or array_position(p_daily_exp,null) is not null or not(0<=all(p_daily_exp)) or not(100000>=all(p_daily_exp)) then raise exception 'Configure seis recompensas de EXP entre 0 e 100.000.'; end if;
 if not exists(select 1 from public.badges where id=p_final_badge_id) then raise exception 'Selecione uma badge válida para o sétimo dia.'; end if;
 -- Activating a new pass automatically archives the previous active configuration.
 if p_is_active then update public.daily_battle_passes set is_active=false,updated_at=now() where is_active and id is distinct from p_pass_id; end if;
 if p_pass_id is null then
  insert into public.daily_battle_passes(title,description,starts_on,ends_on,daily_exp,final_badge_id,is_active,created_by)
  values(trim(p_title),coalesce(p_description,''),p_starts_on,p_ends_on,p_daily_exp,p_final_badge_id,p_is_active,auth.uid()) returning id into v_id;
 else
  update public.daily_battle_passes set title=trim(p_title),description=coalesce(p_description,''),starts_on=p_starts_on,ends_on=p_ends_on,daily_exp=p_daily_exp,final_badge_id=p_final_badge_id,is_active=p_is_active,updated_at=now() where id=p_pass_id returning id into v_id;
  if v_id is null then raise exception 'Passe não encontrado.'; end if;
 end if;
 return v_id;
end;$function$;