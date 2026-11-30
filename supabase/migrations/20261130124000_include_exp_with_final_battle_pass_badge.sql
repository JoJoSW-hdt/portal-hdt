alter table public.daily_battle_passes alter column daily_exp set default array[25,35,45,55,65,80,100]::integer[];
alter table public.daily_battle_passes drop constraint if exists daily_battle_passes_rewards_check;
alter table public.daily_battle_passes add constraint daily_battle_passes_rewards_check check(cardinality(daily_exp)=7 and array_position(daily_exp,null) is null and 0<=all(daily_exp) and 100000>=all(daily_exp));
update public.daily_battle_passes set daily_exp=array_append(daily_exp,100) where cardinality(daily_exp)=6;
create or replace function public.admin_save_daily_battle_pass(p_pass_id uuid,p_title text,p_description text,p_starts_on date,p_ends_on date,p_daily_exp integer[],p_final_badge_id uuid,p_is_active boolean)
returns uuid language plpgsql security definer set search_path to 'pg_catalog','public' as $function$
declare v_id uuid;
begin
 if not exists(select 1 from public.profiles where id=auth.uid() and status='approved' and role='founder') then raise exception 'Somente o Fundador pode configurar o Passe de Presença.'; end if;
 if p_title is null or char_length(trim(p_title)) not between 2 and 70 then raise exception 'O título deve ter entre 2 e 70 caracteres.'; end if;
 if p_starts_on is null or p_ends_on is null or p_ends_on<p_starts_on then raise exception 'Período de ativação inválido.'; end if;
 if p_daily_exp is null or cardinality(p_daily_exp)<>7 or array_position(p_daily_exp,null) is not null or not(0<=all(p_daily_exp)) or not(100000>=all(p_daily_exp)) then raise exception 'Configure sete recompensas de EXP entre 0 e 100.000.'; end if;
 if not exists(select 1 from public.badges where id=p_final_badge_id) then raise exception 'Selecione uma badge válida para o sétimo dia.'; end if;
 if p_is_active then update public.daily_battle_passes set is_active=false,updated_at=now() where is_active and id is distinct from p_pass_id; end if;
 if p_pass_id is null then insert into public.daily_battle_passes(title,description,starts_on,ends_on,daily_exp,final_badge_id,is_active,created_by) values(trim(p_title),coalesce(p_description,''),p_starts_on,p_ends_on,p_daily_exp,p_final_badge_id,p_is_active,auth.uid()) returning id into v_id;
 else update public.daily_battle_passes set title=trim(p_title),description=coalesce(p_description,''),starts_on=p_starts_on,ends_on=p_ends_on,daily_exp=p_daily_exp,final_badge_id=p_final_badge_id,is_active=p_is_active,updated_at=now() where id=p_pass_id returning id into v_id; if v_id is null then raise exception 'Passe não encontrado.'; end if; end if;
 return v_id;
end;$function$;
create or replace function public.claim_daily_battle_pass_reward()
returns jsonb language plpgsql security definer set search_path to 'pg_catalog','public' as $function$
declare v_member uuid:=auth.uid(); v_today date:=(now() at time zone 'America/Sao_Paulo')::date; v_pass public.daily_battle_passes%rowtype; v_day integer; v_exp integer; v_badge_name text; v_inserted integer;
begin
 if v_member is null or not exists(select 1 from public.profiles where id=v_member and status='approved') then raise exception 'Entre no portal com uma conta aprovada para resgatar a recompensa.'; end if;
 perform 1 from public.profiles where id=v_member for update;
 select * into v_pass from public.daily_battle_passes where is_active and v_today between starts_on and ends_on order by created_at desc limit 1;
 if not found then raise exception 'Não há Passe de Presença ativo hoje.'; end if;
 if exists(select 1 from public.daily_battle_pass_claims where pass_id=v_pass.id and member_id=v_member and claim_date=v_today) then raise exception 'Você já resgatou a recompensa de hoje.'; end if;
 select count(*)+1 into v_day from public.daily_battle_pass_claims where pass_id=v_pass.id and member_id=v_member;
 if v_day>7 then raise exception 'Você já concluiu este Passe de Presença.'; end if;
 insert into public.daily_battle_pass_claims(pass_id,member_id,claim_date,day_number) values(v_pass.id,v_member,v_today,v_day);
 v_exp:=v_pass.daily_exp[v_day];
 if v_exp>0 then insert into public.member_exp_transactions(member_id,amount,source_type,source_key,reason,created_by) values(v_member,v_exp,'daily_pass',v_pass.id::text||':'||v_day::text,'Passe de Presença: '||v_pass.title||' · Dia '||v_day,null); end if;
 if v_day<7 then return jsonb_build_object('day',v_day,'exp',v_exp,'badge_awarded',false,'completed',false); end if;
 select name into v_badge_name from public.badges where id=v_pass.final_badge_id;
 insert into public.member_badges(member_id,badge_id,granted_by) values(v_member,v_pass.final_badge_id,null) on conflict(member_id,badge_id) do nothing;
 get diagnostics v_inserted=row_count;
 return jsonb_build_object('day',7,'exp',v_exp,'badge_awarded',v_inserted=1,'badge_already_owned',v_inserted=0,'badge_name',v_badge_name,'completed',true);
end;$function$;