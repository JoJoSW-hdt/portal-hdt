alter table public.community_ranks alter column min_days set default 0;
update public.community_ranks set min_days=0 where min_days<>0;
alter table public.member_exp_transactions drop constraint if exists member_exp_transactions_source_type_check;
alter table public.member_exp_transactions add constraint member_exp_transactions_source_type_check check (source_type=any(array['manual','badge','adjustment','daily_pass']::text[]));
create table if not exists public.daily_battle_passes (
 id uuid primary key default gen_random_uuid(),
 title text not null check(char_length(trim(title)) between 2 and 70),
 description text not null default '' check(char_length(description)<=240),
 starts_on date not null, ends_on date not null,
 daily_exp integer[] not null default array[25,35,45,55,65,80]::integer[],
 final_badge_id uuid not null references public.badges(id) on delete restrict,
 is_active boolean not null default false,
 created_by uuid references public.profiles(id) on delete set null,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint daily_battle_passes_dates_check check(ends_on>=starts_on),
 constraint daily_battle_passes_rewards_check check(cardinality(daily_exp)=6 and array_position(daily_exp,null) is null and 0<=all(daily_exp) and 100000>=all(daily_exp))
);
create unique index if not exists daily_battle_passes_one_active_idx on public.daily_battle_passes(is_active) where is_active=true;
create table if not exists public.daily_battle_pass_claims (
 id uuid primary key default gen_random_uuid(),
 pass_id uuid not null references public.daily_battle_passes(id) on delete cascade,
 member_id uuid not null references public.profiles(id) on delete cascade,
 claim_date date not null, day_number integer not null check(day_number between 1 and 7),
 claimed_at timestamptz not null default now(),
 unique(pass_id,member_id,claim_date), unique(pass_id,member_id,day_number)
);
create index if not exists daily_battle_pass_claims_member_idx on public.daily_battle_pass_claims(member_id,pass_id,day_number);
alter table public.daily_battle_passes enable row level security;
alter table public.daily_battle_pass_claims enable row level security;
create policy "Active battle passes are visible" on public.daily_battle_passes for select to anon,authenticated using(is_active=true and (now() at time zone 'America/Sao_Paulo')::date between starts_on and ends_on);
create policy "Founder can read all battle passes" on public.daily_battle_passes for select to authenticated using(exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.status='approved' and p.role='founder'));
create policy "Members read their own daily pass claims" on public.daily_battle_pass_claims for select to authenticated using(member_id=(select auth.uid()));
grant select on public.daily_battle_passes to anon,authenticated;
grant select on public.daily_battle_pass_claims to authenticated;
revoke insert,update,delete on public.daily_battle_passes from anon,authenticated;
revoke insert,update,delete on public.daily_battle_pass_claims from anon,authenticated;
create or replace function public.admin_save_daily_battle_pass(p_pass_id uuid,p_title text,p_description text,p_starts_on date,p_ends_on date,p_daily_exp integer[],p_final_badge_id uuid,p_is_active boolean)
returns uuid language plpgsql security definer set search_path to 'pg_catalog','public' as $function$
declare v_id uuid;
begin
 if not exists(select 1 from public.profiles where id=auth.uid() and status='approved' and role='founder') then raise exception 'Somente o Fundador pode configurar o Passe de Presença.'; end if;
 if p_title is null or char_length(trim(p_title)) not between 2 and 70 then raise exception 'O título deve ter entre 2 e 70 caracteres.'; end if;
 if p_starts_on is null or p_ends_on is null or p_ends_on<p_starts_on then raise exception 'Período de ativação inválido.'; end if;
 if p_daily_exp is null or cardinality(p_daily_exp)<>6 or array_position(p_daily_exp,null) is not null or not(0<=all(p_daily_exp)) or not(100000>=all(p_daily_exp)) then raise exception 'Configure seis recompensas de EXP entre 0 e 100.000.'; end if;
 if not exists(select 1 from public.badges where id=p_final_badge_id) then raise exception 'Selecione uma badge válida para o sétimo dia.'; end if;
 if p_is_active and exists(select 1 from public.daily_battle_passes where is_active and id is distinct from p_pass_id) then raise exception 'Desative o outro passe antes de ativar este.'; end if;
 if p_pass_id is null then
  insert into public.daily_battle_passes(title,description,starts_on,ends_on,daily_exp,final_badge_id,is_active,created_by) values(trim(p_title),coalesce(p_description,''),p_starts_on,p_ends_on,p_daily_exp,p_final_badge_id,p_is_active,auth.uid()) returning id into v_id;
 else
  update public.daily_battle_passes set title=trim(p_title),description=coalesce(p_description,''),starts_on=p_starts_on,ends_on=p_ends_on,daily_exp=p_daily_exp,final_badge_id=p_final_badge_id,is_active=p_is_active,updated_at=now() where id=p_pass_id returning id into v_id;
  if v_id is null then raise exception 'Passe não encontrado.'; end if;
 end if;
 return v_id;
end;$function$;
create or replace function public.claim_daily_battle_pass_reward()
returns jsonb language plpgsql security definer set search_path to 'pg_catalog','public' as $function$
declare v_member uuid:=auth.uid(); v_today date:=(now() at time zone 'America/Sao_Paulo')::date; v_pass public.daily_battle_passes%rowtype; v_day integer; v_exp integer; v_badge_name text; v_inserted integer;
begin
 if v_member is null or not exists(select 1 from public.profiles where id=v_member and status='approved') then raise exception 'Entre no portal com uma conta aprovada para resgatar a recompensa.'; end if;
 perform 1 from public.profiles where id=v_member for update;
 select * into v_pass from public.daily_battle_passes where is_active and v_today between starts_on and ends_on order by created_at desc limit 1 for update;
 if not found then raise exception 'Não há Passe de Presença ativo hoje.'; end if;
 if exists(select 1 from public.daily_battle_pass_claims where pass_id=v_pass.id and member_id=v_member and claim_date=v_today) then raise exception 'Você já resgatou a recompensa de hoje.'; end if;
 select count(*)+1 into v_day from public.daily_battle_pass_claims where pass_id=v_pass.id and member_id=v_member;
 if v_day>7 then raise exception 'Você já concluiu este Passe de Presença.'; end if;
 insert into public.daily_battle_pass_claims(pass_id,member_id,claim_date,day_number) values(v_pass.id,v_member,v_today,v_day);
 if v_day<7 then
  v_exp:=v_pass.daily_exp[v_day];
  if v_exp>0 then insert into public.member_exp_transactions(member_id,amount,source_type,source_key,reason,created_by) values(v_member,v_exp,'daily_pass',v_pass.id::text||':'||v_day::text,'Passe de Presença: '||v_pass.title||' · Dia '||v_day,null); end if;
  return jsonb_build_object('day',v_day,'exp',v_exp,'badge_awarded',false,'completed',false);
 end if;
 select name into v_badge_name from public.badges where id=v_pass.final_badge_id;
 insert into public.member_badges(member_id,badge_id,granted_by) values(v_member,v_pass.final_badge_id,null) on conflict(member_id,badge_id) do nothing;
 get diagnostics v_inserted=row_count;
 return jsonb_build_object('day',7,'exp',0,'badge_awarded',v_inserted=1,'badge_already_owned',v_inserted=0,'badge_name',v_badge_name,'completed',true);
end;$function$;
create or replace function public.sync_member_rank_from_exp()
returns trigger language plpgsql security definer set search_path to 'pg_catalog','public' as $function$
declare v_total bigint; v_rank_id uuid;
begin
 select coalesce(sum(amount),0) into v_total from public.member_exp_transactions where member_id=new.member_id;
 select id into v_rank_id from public.community_ranks where active and min_exp<=v_total order by min_exp desc,sort_order desc limit 1;
 update public.profiles set community_rank_id=v_rank_id,updated_at=now() where id=new.member_id and status='approved' and community_rank_id is distinct from v_rank_id;
 return new;
end;$function$;
drop trigger if exists sync_member_rank_after_exp on public.member_exp_transactions;
create trigger sync_member_rank_after_exp after insert on public.member_exp_transactions for each row execute function public.sync_member_rank_from_exp();
create or replace function public.admin_save_community_rank(p_rank_id uuid,p_name text,p_description text,p_color text,p_sort_order integer,p_min_days integer,p_min_exp integer,p_active boolean)
returns uuid language plpgsql security definer set search_path to 'pg_catalog','public' as $function$
declare v_id uuid;
begin
 if not exists(select 1 from public.profiles where id=auth.uid() and status='approved' and role='founder') then raise exception 'Somente o Fundador pode gerenciar patentes.'; end if;
 if p_name is null or char_length(trim(p_name)) not between 2 and 40 then raise exception 'Nome de patente inválido.'; end if;
 if p_color !~ '^#[0-9A-Fa-f]{6}$' then raise exception 'Cor inválida.'; end if;
 if p_sort_order<1 or p_min_exp<0 then raise exception 'Critérios inválidos.'; end if;
 if p_rank_id is null then insert into public.community_ranks(name,description,color,sort_order,min_days,min_exp,active) values(trim(p_name),coalesce(p_description,''),p_color,p_sort_order,0,p_min_exp,p_active) returning id into v_id;
 else update public.community_ranks set name=trim(p_name),description=coalesce(p_description,''),color=p_color,sort_order=p_sort_order,min_days=0,min_exp=p_min_exp,active=p_active,updated_at=now() where id=p_rank_id returning id into v_id; if v_id is null then raise exception 'Patente não encontrada.'; end if; end if;
 update public.profiles p set community_rank_id=(select r.id from public.community_ranks r where r.active and r.min_exp<=coalesce((select sum(t.amount) from public.member_exp_transactions t where t.member_id=p.id),0) order by r.min_exp desc,r.sort_order desc limit 1),updated_at=now() where p.status='approved';
 return v_id;
end;$function$;
create or replace function public.admin_scan_rank_promotions()
returns integer language plpgsql security definer set search_path to 'pg_catalog','public' as $function$
declare v_count integer;
begin
 if not exists(select 1 from public.profiles where id=auth.uid() and status='approved' and role='founder') then raise exception 'Somente o Fundador pode verificar patentes.'; end if;
 update public.profiles p set community_rank_id=(select r.id from public.community_ranks r where r.active and r.min_exp<=coalesce((select sum(t.amount) from public.member_exp_transactions t where t.member_id=p.id),0) order by r.min_exp desc,r.sort_order desc limit 1),updated_at=now()
 where p.status='approved' and p.community_rank_id is distinct from (select r.id from public.community_ranks r where r.active and r.min_exp<=coalesce((select sum(t.amount) from public.member_exp_transactions t where t.member_id=p.id),0) order by r.min_exp desc,r.sort_order desc limit 1);
 get diagnostics v_count=row_count; return v_count;
end;$function$;
revoke all on function public.admin_save_daily_battle_pass(uuid,text,text,date,date,integer[],uuid,boolean) from public,anon;
grant execute on function public.admin_save_daily_battle_pass(uuid,text,text,date,date,integer[],uuid,boolean) to authenticated;
revoke all on function public.claim_daily_battle_pass_reward() from public,anon;
grant execute on function public.claim_daily_battle_pass_reward() to authenticated;
revoke all on function public.sync_member_rank_from_exp() from public,anon,authenticated;