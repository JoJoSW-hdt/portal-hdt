create or replace function public.claim_daily_battle_pass_reward()
returns jsonb language plpgsql security definer set search_path to 'pg_catalog','public' as $function$
declare
 v_member uuid:=auth.uid();
 v_today date:=(now() at time zone 'America/Sao_Paulo')::date;
 v_pass public.daily_battle_passes%rowtype;
 v_day integer;
 v_exp integer;
 v_badge_name text;
 v_inserted integer;
begin
 if v_member is null or not exists(select 1 from public.profiles where id=v_member and status='approved') then
  raise exception 'Entre no portal com uma conta aprovada para resgatar a recompensa.';
 end if;
 -- Serialize claims by member, not globally by pass, while preventing double-clicks and parallel tabs.
 perform 1 from public.profiles where id=v_member for update;
 select * into v_pass from public.daily_battle_passes
 where is_active and v_today between starts_on and ends_on
 order by created_at desc limit 1;
 if not found then raise exception 'Não há Passe de Presença ativo hoje.'; end if;
 if exists(select 1 from public.daily_battle_pass_claims where pass_id=v_pass.id and member_id=v_member and claim_date=v_today) then
  raise exception 'Você já resgatou a recompensa de hoje.';
 end if;
 select count(*)+1 into v_day from public.daily_battle_pass_claims where pass_id=v_pass.id and member_id=v_member;
 if v_day>7 then raise exception 'Você já concluiu este Passe de Presença.'; end if;
 insert into public.daily_battle_pass_claims(pass_id,member_id,claim_date,day_number) values(v_pass.id,v_member,v_today,v_day);
 if v_day<7 then
  v_exp:=v_pass.daily_exp[v_day];
  if v_exp>0 then
   insert into public.member_exp_transactions(member_id,amount,source_type,source_key,reason,created_by)
   values(v_member,v_exp,'daily_pass',v_pass.id::text||':'||v_day::text,'Passe de Presença: '||v_pass.title||' · Dia '||v_day,null);
  end if;
  return jsonb_build_object('day',v_day,'exp',v_exp,'badge_awarded',false,'completed',false);
 end if;
 select name into v_badge_name from public.badges where id=v_pass.final_badge_id;
 insert into public.member_badges(member_id,badge_id,granted_by)
 values(v_member,v_pass.final_badge_id,null) on conflict(member_id,badge_id) do nothing;
 get diagnostics v_inserted=row_count;
 return jsonb_build_object('day',7,'exp',0,'badge_awarded',v_inserted=1,'badge_already_owned',v_inserted=0,'badge_name',v_badge_name,'completed',true);
end;$function$;