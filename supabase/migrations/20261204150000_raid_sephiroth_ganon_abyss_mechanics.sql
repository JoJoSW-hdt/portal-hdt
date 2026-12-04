-- Boss mechanics for Sephiroth, Ganon and Abyss.
alter table public.raid_boss_progress
  add column if not exists shield_hp integer not null default 0 check (shield_hp >= 0),
  add column if not exists shield_max_hp integer not null default 0 check (shield_max_hp >= 0),
  add column if not exists turn_count integer not null default 0 check (turn_count >= 0),
  add column if not exists weakness_multiplier numeric(2,1) not null default 1.0
    check (weakness_multiplier between 1.0 and 5.0);

alter table public.raid_players
  add column if not exists actions_lost_next_turn smallint not null default 0
    check (actions_lost_next_turn between 0 and 1);

update public.raid_boss_progress
set max_hp=8000,hp=8000
where boss_index=2 and defeated_at is null;

update public.raid_boss_progress
set shield_hp=1500,shield_max_hp=1500
where boss_index=3 and defeated_at is null and shield_hp=0;

-- Ganon's defense and Abyss's shield are independent of boss HP.
create or replace function private.apply_raid_boss_damage(
  p_boss_index smallint,
  p_action text,
  p_class_key text,
  p_damage integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_boss public.raid_boss_progress%rowtype;
  v_shield_damage integer := 0;
  v_hp_damage integer := 0;
  v_blocked boolean := false;
  v_kind text := null;
begin
  select * into v_boss
  from public.raid_boss_progress
  where boss_index=p_boss_index
  for update;

  if not found then raise exception 'Chefe não encontrado.'; end if;

  if p_boss_index=3 and v_boss.shield_hp>0 then
    v_kind := 'defense';
    if p_action='light' and p_class_key='cleric' then
      v_shield_damage := least(v_boss.shield_hp,greatest(0,p_damage));
      v_hp_damage := greatest(0,p_damage-v_shield_damage);
    else
      v_blocked := true;
    end if;
  elsif p_boss_index=4 and v_boss.shield_hp>0 then
    v_kind := 'shield';
    if p_action in ('attack','heavy','precision') then
      v_shield_damage := least(v_boss.shield_hp,greatest(0,p_damage));
      v_hp_damage := greatest(0,p_damage-v_shield_damage);
    else
      v_blocked := true;
    end if;
  else
    v_hp_damage := greatest(0,p_damage);
  end if;

  update public.raid_boss_progress
  set shield_hp=greatest(0,shield_hp-v_shield_damage),
      hp=greatest(0,hp-v_hp_damage),
      shield_max_hp=case when shield_hp-v_shield_damage=0 then 0 else shield_max_hp end
  where boss_index=p_boss_index
  returning * into v_boss;

  return jsonb_build_object(
    'boss_hp',v_boss.hp,
    'damage',v_shield_damage+v_hp_damage,
    'hp_damage',v_hp_damage,
    'shield_damage',v_shield_damage,
    'shield_hp',v_boss.shield_hp,
    'shield_max_hp',v_boss.shield_max_hp,
    'shield_type',v_kind,
    'blocked',v_blocked
  );
end;
$function$;

revoke all on function private.apply_raid_boss_damage(smallint,text,text,integer) from public,anon,authenticated;

-- Resolve one daily boss turn. Sephiroth and Abyss hit every living hero.
create or replace function private.resolve_raid_daily_turn(
  p_boss_index smallint,
  p_day date,
  p_rathalos_multiplier numeric
)
returns void
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_boss public.raid_boss_progress%rowtype;
  v_player record;
  v_guard record;
  v_stolen record;
  v_boss_attack integer;
  v_damage integer;
  v_dodged boolean;
  v_defense_active boolean;
  v_revived integer;
begin
  select * into v_boss
  from public.raid_boss_progress
  where boss_index=p_boss_index and defeated_at is null;

  if not found then return; end if;

  if p_boss_index=4 then
    update public.raid_boss_progress
    set turn_count=turn_count+1,
        weakness_multiplier=round((1+random()*4)::numeric,1)
    where boss_index=4
    returning * into v_boss;

    if mod(v_boss.turn_count,4)=0 then
      update public.raid_boss_progress
      set shield_hp=shield_hp+500,
          shield_max_hp=shield_hp+500
      where boss_index=4
      returning * into v_boss;

      insert into public.raid_battle_events(actor_name,event_type,description,details)
      values ('Abyss','boss_shield',
        'Abyss envolveu-se em uma barreira sombria de 500 HP! Apenas ataques físicos conseguem destruí-la.',
        jsonb_build_object('boss','Abyss','shield_hp',v_boss.shield_hp,
          'shield_max_hp',v_boss.shield_max_hp,'turn',v_boss.turn_count));
    end if;

    insert into public.raid_battle_events(actor_name,event_type,description,details)
    values ('Abyss','weakness_shift',
      'A fraqueza elemental de Abyss mudou neste turno: Terra recebe ' ||
        to_char(v_boss.weakness_multiplier,'FM0.0') || 'x de dano.',
      jsonb_build_object('boss','Abyss','weakness_multiplier',v_boss.weakness_multiplier,
        'turn',v_boss.turn_count));
  end if;

  v_boss_attack := case p_boss_index
    when 1 then round(105*coalesce(p_rathalos_multiplier,1))::integer
    when 2 then 125
    when 3 then 145
    else 165
  end;
  v_boss_attack := greatest(1,round(v_boss_attack*1.5)::integer);

  select exists(
    select 1 from public.raid_game_state
    where id=true and group_defense_until>=p_day
  ) into v_defense_active;

  if p_boss_index in (2,4) then
    -- Abyss steals one action from one random living hero for this incoming turn.
    if p_boss_index=4 then
      select rp.user_id,p.display_name
      into v_stolen
      from public.raid_players rp
      join public.raid_registrations rr on rr.user_id=rp.user_id
      join public.profiles p on p.id=rp.user_id
      where p.status='approved' and rp.hp>0
      order by random()
      limit 1;

      if found then
        update public.raid_players
        set actions_lost_next_turn=1
        where user_id=v_stolen.user_id;

        insert into public.raid_battle_events(actor_name,event_type,description,details)
        values ('Abyss','action_eaten',
          'Abyss devorou uma ação de ' || v_stolen.display_name ||
          '! No próximo turno, esse herói começará com uma ação a menos.',
          jsonb_build_object('target_id',v_stolen.user_id,'target_name',v_stolen.display_name,
            'actions_lost',1,'turn',v_boss.turn_count));
      end if;
    end if;

    for v_player in
      select rp.user_id,rp.class_key,rp.hp,rp.guarded_until,p.display_name
      from public.raid_players rp
      join public.raid_registrations rr on rr.user_id=rp.user_id
      join public.profiles p on p.id=rp.user_id
      where p.status='approved' and rp.hp>0
      order by p.display_name
    loop
      v_dodged := false;
      v_damage := v_boss_attack;

      if v_defense_active then
        v_damage := greatest(1,round(v_damage*0.75)::integer);
      end if;

      if v_player.class_key='hunter' and random()<0.30 then
        v_dodged := true;
        v_damage := 0;
      elsif v_player.class_key='knight' and v_player.guarded_until=p_day-1 then
        v_damage := greatest(1,round(v_damage*0.30)::integer);
      end if;

      if v_dodged then
        insert into public.raid_battle_events(actor_id,actor_name,event_type,description,details)
        values (v_player.user_id,v_player.display_name,'dodge',
          v_player.display_name || ' esquivou do ataque em área de ' ||
            case p_boss_index when 2 then 'Sephiroth' else 'Abyss' end || '!',
          jsonb_build_object('boss',case p_boss_index when 2 then 'Sephiroth' else 'Abyss' end,
            'cycle_date',p_day,'special_attack',true,'area_attack',true,'chance',0.30));
      else
        update public.raid_players
        set hp=greatest(0,hp-v_damage),updated_at=now()
        where user_id=v_player.user_id;

        insert into public.raid_battle_events(actor_name,event_type,description,details)
        values (
          case p_boss_index when 2 then 'Sephiroth' else 'Abyss' end,
          'boss_attack',
          case p_boss_index
            when 2 then 'Sephiroth lançou um GOLPE ESPECIAL EM ÁREA e atingiu ' ||
              v_player.display_name || ', causando ' || v_damage || ' de dano!'
            else 'Abyss liberou sua devastação em área e atingiu ' ||
              v_player.display_name || ', causando ' || v_damage || ' de dano!'
          end,
          jsonb_build_object('target_id',v_player.user_id,'damage',v_damage,
            'cycle_date',p_day,'special_attack',true,'area_attack',true,
            'boss_index',p_boss_index));
      end if;
    end loop;
  else
    -- Rathalos and Ganon retain the existing single-target special with Knight interception.
    select rp.user_id,rp.class_key,rp.hp,rp.guarded_until,p.display_name
    into v_player
    from public.raid_players rp
    join public.raid_registrations rr on rr.user_id=rp.user_id
    join public.profiles p on p.id=rp.user_id
    where p.status='approved' and rp.hp>0
    order by random()
    limit 1;

    if found then
      v_damage := v_boss_attack;
      if v_defense_active then
        v_damage := greatest(1,round(v_damage*0.75)::integer);
      end if;

      if v_player.class_key<>'knight' then
        select rp.user_id,rp.class_key,rp.hp,rp.guarded_until,p.display_name
        into v_guard
        from public.raid_players rp
        join public.raid_registrations rr on rr.user_id=rp.user_id
        join public.profiles p on p.id=rp.user_id
        where p.status='approved' and rp.hp>0
          and rp.class_key='knight' and rp.user_id<>v_player.user_id
        order by random()
        limit 1;

        if found and random()<0.30 then
          v_player := v_guard;
          v_damage := greatest(1,round(v_damage*0.50)::integer);
          insert into public.raid_battle_events(actor_name,event_type,description,details)
          values (v_boss.boss_name,'boss_attack',
            v_boss.boss_name || ' interceptado por ' || v_player.display_name ||
            ' (Cavaleiro), que recebeu ' || v_damage || ' de dano no lugar do aliado!',
            jsonb_build_object('target_id',v_player.user_id,'damage',v_damage,
              'cycle_date',p_day,'special_attack',true,'intercepted',true,
              'interceptor_class','knight','intercept_chance',0.30));
        end if;
      end if;

      if v_player.class_key='hunter' and random()<0.30 then
        insert into public.raid_battle_events(actor_id,actor_name,event_type,description,details)
        values (v_player.user_id,v_player.display_name,'dodge',
          v_player.display_name || ' esquivou do golpe especial de ' || v_boss.boss_name || '!',
          jsonb_build_object('boss',v_boss.boss_name,'cycle_date',p_day,
            'special_attack',true,'chance',0.30));
      else
        if v_player.class_key='knight' and v_player.guarded_until=p_day-1 then
          v_damage := greatest(1,round(v_damage*0.30)::integer);
        end if;

        update public.raid_players
        set hp=greatest(0,hp-v_damage),updated_at=now()
        where user_id=v_player.user_id;

        insert into public.raid_battle_events(actor_name,event_type,description,details)
        values (v_boss.boss_name,'boss_attack',
          v_boss.boss_name || ' escolheu ' || v_player.display_name ||
          ' aleatoriamente e lançou um GOLPE ESPECIAL, causando ' || v_damage || ' de dano!',
          jsonb_build_object('target_id',v_player.user_id,'damage',v_damage,
            'cycle_date',p_day,'special_attack',true,'base_damage',v_boss_attack));
      end if;
    else
      insert into public.raid_battle_events(actor_name,event_type,description,details)
      values (v_boss.boss_name,'system',
        v_boss.boss_name || ' procurou um alvo, mas todos os heróis estavam derrotados.',
        jsonb_build_object('cycle_date',p_day,'special_attack',true,'no_target',true));
    end if;
  end if;

  if not exists (
    select 1 from public.raid_players rp
    join public.raid_registrations rr on rr.user_id=rp.user_id
    join public.profiles p on p.id=rp.user_id
    where p.status='approved' and rp.hp>0
  ) then
    update public.raid_players
    set hp=greatest(1,round(max_hp*0.25)::integer),updated_at=now()
    where hp=0 and user_id in (select user_id from public.raid_registrations);
    get diagnostics v_revived=row_count;
    if v_revived>0 then
      insert into public.raid_battle_events(actor_name,event_type,description,details)
      values ('Expedição','system',
        'A expedição inteira caiu, mas os heróis conseguiram recuar e se recuperar com 25% do HP.',
        jsonb_build_object('recovered_heroes',v_revived,'recovery_percent',25,'cycle_date',p_day));
    end if;
  end if;
end;
$function$;

revoke all on function private.resolve_raid_daily_turn(smallint,date,numeric) from public,anon,authenticated;

-- Keep the day progression and delegate only the daily boss attack.
create or replace function private.advance_raid_day(p_today date)
returns void
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_state public.raid_game_state%rowtype;
  v_boss public.raid_boss_progress%rowtype;
  v_day date;
begin
  select * into v_state from public.raid_game_state where id=true for update;
  if not found or v_state.status<>'active' then return; end if;

  if p_today>date '2026-12-31' then
    update public.raid_game_state set status='expired',updated_at=now() where id=true;
    insert into public.raid_battle_events(actor_name,event_type,description)
    values ('Expedição','system','O prazo da Raid terminou. A expedição foi encerrada sem concluir todos os guardiões.');
    return;
  end if;
  if p_today<=v_state.cycle_date then return; end if;

  for v_day in
    select gs::date from generate_series(v_state.cycle_date+1,p_today,interval '1 day') as gs
  loop
    if v_day>date '2026-12-31' then
      update public.raid_game_state set status='expired',updated_at=now() where id=true;
      exit;
    end if;

    select * into v_boss
    from public.raid_boss_progress
    where boss_index=(select active_boss from public.raid_game_state where id=true)
      and defeated_at is null;

    if found and not exists (
      select 1 from public.raid_game_state
      where id=true and next_boss_available_on=v_day
    ) then
      perform private.resolve_raid_daily_turn(
        v_boss.boss_index,v_day,coalesce(v_state.rathalos_damage_multiplier,1)
      );
    end if;

    update public.raid_game_state
    set next_boss_available_on=null,updated_at=now()
    where id=true and next_boss_available_on<=v_day;

    update public.raid_players
    set actions_used=least(actions_lost_next_turn,
          case class_key when 'knight' then 2 when 'wizard' then 4 else 3 end),
        actions_lost_next_turn=0,
        action_date=v_day,guarded_until=null,updated_at=now()
    where action_date<v_day;

    update public.raid_game_state
    set cycle_date=v_day,
        group_buff_until=case when group_buff_until<v_day then null else group_buff_until end,
        group_defense_until=case when group_defense_until<v_day then null else group_defense_until end,
        updated_at=now()
    where id=true;

    select * into v_state from public.raid_game_state where id=true;
  end loop;
end;
$function$;

-- Preserve the current combat rules and route boss HP changes through shield logic.
do $migration$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  v_def := pg_get_functiondef('public.raid_perform_action(text,text,integer,text)'::regprocedure);

  v_old := '  v_wizard_counter_count integer := 0;';
  v_new := v_old || E'\n  v_boss_hit jsonb;';
  if position(v_old in v_def)=0 then raise exception 'Não foi possível localizar as declarações de raid_perform_action.'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := '    if (p_target=''rathian'' and v_player.wizard_charge_element=''fire'')' || E'\n' ||
           '       or (p_target<>''rathian'' and v_player.wizard_charge_element = any(v_boss.weaknesses)) then' || E'\n' ||
           '      v_weakness := 2.0;' || E'\n' ||
           '    end if;';
  v_new := '    if (p_target=''rathian'' and v_player.wizard_charge_element=''fire'')' || E'\n' ||
           '       or (p_target<>''rathian'' and v_player.wizard_charge_element = any(v_boss.weaknesses)) then' || E'\n' ||
           '      v_weakness := case when v_boss.boss_index=4 then coalesce(v_boss.weakness_multiplier,1.0) else 2.0 end;' || E'\n' ||
           '    end if;';
  if position(v_old in v_def)=0 then raise exception 'Não foi possível localizar o cálculo de fraqueza do Bruxo.'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := '  if p_target=''rathian'' then' || E'\n' ||
           '    update public.raid_game_state' || E'\n' ||
           '      set rathian_hp=greatest(0,rathian_hp-v_damage),updated_at=now()' || E'\n' ||
           '      where id=true returning rathian_hp into v_next_hp;' || E'\n' ||
           '  else' || E'\n' ||
           '    update public.raid_boss_progress' || E'\n' ||
           '      set hp=greatest(0,hp-v_damage)' || E'\n' ||
           '      where boss_index=v_boss.boss_index' || E'\n' ||
           '      returning hp into v_next_hp;' || E'\n' ||
           '  end if;';
  v_new := '  if p_target=''rathian'' then' || E'\n' ||
           '    update public.raid_game_state' || E'\n' ||
           '      set rathian_hp=greatest(0,rathian_hp-v_damage),updated_at=now()' || E'\n' ||
           '      where id=true returning rathian_hp into v_next_hp;' || E'\n' ||
           '  else' || E'\n' ||
           '    v_boss_hit := private.apply_raid_boss_damage(v_boss.boss_index,p_action,v_player.class_key,v_damage);' || E'\n' ||
           '    v_next_hp := (v_boss_hit->>''boss_hp'')::integer;' || E'\n' ||
           '    v_damage := (v_boss_hit->>''damage'')::integer;' || E'\n' ||
           '    if coalesce((v_boss_hit->>''blocked'')::boolean,false) then' || E'\n' ||
           '      v_description := v_description || '' teve o golpe bloqueado pela '' || case v_boss.boss_index when 3 then ''Defesa de Ganon'' else ''barreira de Abyss'' end;' || E'\n' ||
           '    elsif coalesce((v_boss_hit->>''shield_damage'')::integer,0)>0 then' || E'\n' ||
           '      v_description := v_description || '' atingiu a '' || case v_boss.boss_index when 3 then ''Defesa de Ganon'' else ''barreira de Abyss'' end || '' (' || (v_boss_hit->>''shield_damage'') || '' de dano)' ;' || E'\n' ||
           '    end if;' || E'\n' ||
           '  end if;';
  if position(v_old in v_def)=0 then raise exception 'Não foi possível localizar a atualização de HP do chefe.'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := '        ''physical_weakness_multiplier'',v_physical_multiplier,' || E'\n' ||
           '        ''target'',p_target));';
  v_new := '        ''physical_weakness_multiplier'',v_physical_multiplier,' || E'\n' ||
           '        ''target'',p_target,' || E'\n' ||
           '        ''shield_hp'',case when p_target=''rathian'' then 0 else (v_boss_hit->>''shield_hp'')::integer end,' || E'\n' ||
           '        ''shield_max_hp'',case when p_target=''rathian'' then 0 else (v_boss_hit->>''shield_max_hp'')::integer end,' || E'\n' ||
           '        ''shield_damage'',case when p_target=''rathian'' then 0 else (v_boss_hit->>''shield_damage'')::integer end,' || E'\n' ||
           '        ''hp_damage'',case when p_target=''rathian'' then v_damage else (v_boss_hit->>''hp_damage'')::integer end,' || E'\n' ||
           '        ''blocked'',case when p_target=''rathian'' then false else coalesce((v_boss_hit->>''blocked'')::boolean,false) end));';
  if position(v_old in v_def)=0 then raise exception 'Não foi possível localizar os detalhes do evento de dano.'; end if;
  v_def := replace(v_def,v_old,v_new);

  execute v_def;
end;
$migration$;

-- Expose the new boss bars and current Abyss vulnerability to the game UI.
do $migration$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  v_def := pg_get_functiondef('public.raid_game_state()'::regprocedure);
  v_old := '      ''art_url'',v_boss.art_url';
  v_new := '      ''art_url'',v_boss.art_url,' || E'\n' ||
           '      ''shield_hp'',v_boss.shield_hp,' || E'\n' ||
           '      ''shield_max_hp'',v_boss.shield_max_hp,' || E'\n' ||
           '      ''shield_type'',case v_boss.boss_index when 3 then ''defense'' when 4 then ''shield'' else null end,' || E'\n' ||
           '      ''turn_count'',v_boss.turn_count,' || E'\n' ||
           '      ''weakness_multiplier'',v_boss.weakness_multiplier';
  if position(v_old in v_def)=0 then raise exception 'Não foi possível localizar o JSON do chefe em raid_game_state.'; end if;
  v_def := replace(v_def,v_old,v_new);
  execute v_def;
end;
$migration$;
