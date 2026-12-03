create or replace function public.raid_perform_action(
  p_action text,
  p_element text default null,
  p_charge_count integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_state public.raid_game_state%rowtype;
  v_player public.raid_players%rowtype;
  v_boss public.raid_boss_progress%rowtype;
  v_name text;
  v_limit integer;
  v_damage integer := 0;
  v_heal integer := 0;
  v_multiplier numeric := 1;
  v_weakness numeric := 1;
  v_base integer := 0;
  v_description text := '';
  v_event_type text := 'skill';
  v_next_hp integer;
  v_remaining integer;
begin
  if v_uid is null or not private.is_raid_chat_participant() then
    raise exception 'Você precisa estar inscrito na Raid para agir.';
  end if;

  perform private.advance_raid_day(v_today);

  select * into v_state from public.raid_game_state where id=true for update;
  if v_state.status <> 'active' then
    raise exception 'A Raid está encerrada.';
  end if;
  if v_today > date '2026-12-31' then
    raise exception 'A Raid terminou em 31 de dezembro de 2026.';
  end if;

  select * into v_player from public.raid_players where user_id=v_uid for update;
  if not found then raise exception 'Escolha sua classe antes de lutar.'; end if;
  if v_player.hp <= 0 then raise exception 'Seu herói está derrotado. Aguarde a ressurreição de um Clérigo.'; end if;

  v_limit := case v_player.class_key when 'knight' then 2 when 'wizard' then 4 else 3 end;
  if v_player.action_date <> v_today then
    update public.raid_players set action_date=v_today,actions_used=0 where user_id=v_uid;
    v_player.actions_used := 0;
  end if;
  if v_player.actions_used >= v_limit then
    raise exception 'Você já usou todas as suas ações de hoje. Volte amanhã!';
  end if;

  select display_name into v_name from public.profiles where id=v_uid;
  select * into v_boss from public.raid_boss_progress
    where boss_index=v_state.active_boss and defeated_at is null for update;
  if not found then raise exception 'Não há um chefe ativo no momento.'; end if;

  if p_action = 'attack' then
    v_base := case v_player.class_key
      when 'knight' then 115 when 'wizard' then 35 when 'hunter' then 80 else 25 end;
    v_description := v_name || ' atacou ' || v_boss.boss_name;
    v_event_type := 'attack';

  elsif p_action = 'heavy' and v_player.class_key='knight' then
    v_base := 175;
    v_description := v_name || ' usou Golpe Poderoso em ' || v_boss.boss_name;
    v_event_type := 'skill';

  elsif p_action = 'defend' and v_player.class_key='knight' then
    update public.raid_players set guarded_until=v_today,actions_used=actions_used+1,updated_at=now()
      where user_id=v_uid;
    insert into public.raid_battle_events(actor_id,actor_name,event_type,description,details)
      values (v_uid,v_name,'defend',v_name || ' assumiu postura defensiva. O próximo ataque do chefe causará menos dano.',
        jsonb_build_object('guarded_until',v_today));
    return jsonb_build_object('ok',true,'message','Postura defensiva ativada. O próximo golpe será amortecido.');

  elsif p_action = 'precision' and v_player.class_key='hunter' then
    v_base := 130;
    v_description := v_name || ' disparou um Tiro Preciso contra ' || v_boss.boss_name;
    v_event_type := 'skill';

  elsif p_action = 'cast' and v_player.class_key='wizard' then
    if p_element is null or p_element not in ('ice','lightning','fire','earth') then
      raise exception 'Escolha um elemento válido para sua magia.';
    end if;
    if p_charge_count is null or p_charge_count not between 1 and 3 then
      raise exception 'Escolha carregar a magia entre 1 e 3 vezes.';
    end if;
    if v_player.wizard_charge_element is not null then
      raise exception 'Você já está canalizando uma magia. Continue a carga ou libere-a.';
    end if;
    update public.raid_players
      set wizard_charge_element=p_element,wizard_charge_target=p_charge_count,
          wizard_charge_progress=1,actions_used=actions_used+1,updated_at=now()
      where user_id=v_uid;
    insert into public.raid_battle_events(actor_id,actor_name,event_type,description,details)
      values (v_uid,v_name,'charge',
        v_name || ' começou a canalizar uma magia de ' ||
        case p_element when 'ice' then 'Gelo' when 'lightning' then 'Raio'
          when 'fire' then 'Fogo' else 'Terra' end ||
        ' (' || 1 || '/' || p_charge_count || ').',
        jsonb_build_object('element',p_element,'progress',1,'target',p_charge_count));
    return jsonb_build_object('ok',true,'message','Canalização iniciada. Sua carga fica guardada entre os dias.');

  elsif p_action = 'charge' and v_player.class_key='wizard' then
    if v_player.wizard_charge_element is null then
      raise exception 'Você não tem uma magia em canalização.';
    end if;
    if v_player.wizard_charge_progress >= v_player.wizard_charge_target then
      raise exception 'Sua magia já está carregada. Libere-a!';
    end if;
    update public.raid_players
      set wizard_charge_progress=wizard_charge_progress+1,actions_used=actions_used+1,updated_at=now()
      where user_id=v_uid;
    insert into public.raid_battle_events(actor_id,actor_name,event_type,description,details)
      values (v_uid,v_name,'charge',
        v_name || ' carregou a magia de ' ||
        case v_player.wizard_charge_element when 'ice' then 'Gelo' when 'lightning' then 'Raio'
          when 'fire' then 'Fogo' else 'Terra' end ||
        ' (' || (v_player.wizard_charge_progress+1) || '/' || v_player.wizard_charge_target || ').',
        jsonb_build_object('element',v_player.wizard_charge_element,
          'progress',v_player.wizard_charge_progress+1,'target',v_player.wizard_charge_target));
    return jsonb_build_object('ok',true,'message','Carga aumentada. O progresso foi salvo.');

  elsif p_action = 'release' and v_player.class_key='wizard' then
    if v_player.wizard_charge_element is null or
       v_player.wizard_charge_progress < v_player.wizard_charge_target then
      raise exception 'Sua magia ainda não está totalmente carregada.';
    end if;
    v_base := 110;
    v_multiplier := case v_player.wizard_charge_target when 1 then 1.0 when 2 then 1.5 else 2.0 end;
    if v_player.wizard_charge_element = any(v_boss.weaknesses) then v_weakness := 2.0; end if;
    v_damage := round(v_base * v_multiplier * v_weakness)::integer;
    v_description := v_name || ' lançou magia de ' ||
      case v_player.wizard_charge_element when 'ice' then 'Gelo' when 'lightning' then 'Raio'
        when 'fire' then 'Fogo' else 'Terra' end || ' em ' || v_boss.boss_name ||
      ' (' || v_player.wizard_charge_target || ' cargas)';
    v_event_type := 'skill';
    update public.raid_players
      set wizard_charge_element=null,wizard_charge_target=null,wizard_charge_progress=0
      where user_id=v_uid;

  elsif p_action = 'light' and v_player.class_key='cleric' then
    v_base := 65;
    if 'light' = any(v_boss.weaknesses) then v_weakness := 3.2; end if;
    v_damage := round(v_base * v_weakness)::integer;
    v_description := v_name || ' lançou Luz Sagrada contra ' || v_boss.boss_name;
    v_event_type := 'skill';

  elsif p_action = 'heal' and v_player.class_key='cleric' then
    update public.raid_players
      set hp=least(max_hp,hp+65),updated_at=now()
      where hp>0 and user_id in (select user_id from public.raid_registrations);
    get diagnostics v_heal = row_count;
    if v_heal=0 then raise exception 'Não há heróis para curar.'; end if;
    insert into public.raid_battle_events(actor_id,actor_name,event_type,description,details)
      values (v_uid,v_name,'heal',v_name || ' usou Cura em Grupo! Os heróis vivos recuperaram até 65 HP.',
        jsonb_build_object('healing',65,'targets',v_heal));
    update public.raid_players set actions_used=actions_used+1,updated_at=now() where user_id=v_uid;
    return jsonb_build_object('ok',true,'message','Cura em Grupo realizada!');

  elsif p_action = 'buff' and v_player.class_key='cleric' then
    if v_state.group_buff_until is not null and v_state.group_buff_until >= v_today then
      raise exception 'A bênção do grupo já está ativa. Ela não acumula.';
    end if;
    update public.raid_game_state set group_buff_until=v_today,updated_at=now() where id=true;
    insert into public.raid_battle_events(actor_id,actor_name,event_type,description,details)
      values (v_uid,v_name,'buff',v_name || ' lançou Bênção! O dano de todos os heróis aumentou em 25% até o fim do dia.',
        jsonb_build_object('damage_bonus',0.25,'expires_on',v_today));
    update public.raid_players set actions_used=actions_used+1,updated_at=now() where user_id=v_uid;
    return jsonb_build_object('ok',true,'message','Bênção ativada para toda a expedição!');

  elsif p_action = 'resurrect' and v_player.class_key='cleric' then
    update public.raid_players
      set hp=greatest(1,round(max_hp*0.40)::integer),updated_at=now()
      where hp=0 and user_id in (select user_id from public.raid_registrations);
    get diagnostics v_heal = row_count;
    if v_heal=0 then raise exception 'Não há heróis derrotados para ressuscitar.'; end if;
    insert into public.raid_battle_events(actor_id,actor_name,event_type,description,details)
      values (v_uid,v_name,'resurrect',v_name || ' ressuscitou ' || v_heal ||
        case when v_heal=1 then ' herói derrotado!' else ' heróis derrotados!' end ||
        ' Cada um voltou com 40% do HP.',
        jsonb_build_object('targets',v_heal,'revive_percent',40));
    update public.raid_players set actions_used=actions_used+1,updated_at=now() where user_id=v_uid;
    return jsonb_build_object('ok',true,'message','Ressurreição realizada!');

  elsif p_action = 'potion' then
    if v_player.potions_remaining <= 0 then raise exception 'Você já usou suas 3 poções desta Raid.'; end if;
    if v_player.hp >= v_player.max_hp then raise exception 'Seu HP já está completo. Guarde a poção para quando precisar.'; end if;
    v_heal := greatest(1,round(v_player.max_hp*0.35)::integer);
    update public.raid_players
      set hp=least(max_hp,hp+v_heal),potions_remaining=potions_remaining-1,
          actions_used=actions_used+1,updated_at=now()
      where user_id=v_uid;
    insert into public.raid_battle_events(actor_id,actor_name,event_type,description,details)
      values (v_uid,v_name,'potion',v_name || ' usou uma Poção e recuperou até ' || v_heal || ' HP. Restam ' ||
        (v_player.potions_remaining-1) || ' poções nesta Raid.',
        jsonb_build_object('healing',v_heal,'potions_left',v_player.potions_remaining-1));
    return jsonb_build_object('ok',true,'message','Poção utilizada. Restam ' || (v_player.potions_remaining-1) || ' para toda a Raid.');

  else
    raise exception 'Ação inválida para sua classe.';
  end if;

  if v_damage=0 then
    if v_base=0 then raise exception 'Ação inválida para sua classe.'; end if;
    v_damage := round(v_base * v_multiplier * v_weakness)::integer;
  end if;

  if v_state.group_buff_until is not null and v_state.group_buff_until >= v_today then
    v_damage := round(v_damage*1.25)::integer;
    v_description := v_description || ' (Bênção +25%)';
  end if;
  v_description := v_description || ' e causou ' || v_damage || ' de dano';

  update public.raid_boss_progress
    set hp=greatest(0,hp-v_damage)
    where boss_index=v_boss.boss_index
    returning hp into v_next_hp;

  update public.raid_players
    set actions_used=actions_used+1,updated_at=now()
    where user_id=v_uid;

  insert into public.raid_battle_events(actor_id,actor_name,event_type,description,details)
    values (v_uid,v_name,v_event_type,v_description || '.',
      jsonb_build_object('damage',v_damage,'boss',v_boss.boss_name,'boss_hp',v_next_hp,
        'weakness_multiplier',v_weakness,'charge_multiplier',v_multiplier));

  if v_next_hp <= 0 then
    update public.raid_boss_progress set hp=0,defeated_at=now()
      where boss_index=v_boss.boss_index;
    insert into public.raid_battle_events(actor_id,actor_name,event_type,description,details)
      values (v_uid,v_name,'boss_defeated','A expedição derrotou ' || v_boss.boss_name || '!',
        jsonb_build_object('boss_index',v_boss.boss_index));
    if v_boss.boss_index < 4 then
      update public.raid_game_state
        set active_boss=v_boss.boss_index+1,group_buff_until=null,updated_at=now()
        where id=true;
      insert into public.raid_battle_events(actor_name,event_type,description,details)
        values ('Expedição','boss_unlocked',
          'O próximo guardião foi liberado: ' ||
          (select boss_name from public.raid_boss_progress where boss_index=v_boss.boss_index+1) || '!',
          jsonb_build_object('boss_index',v_boss.boss_index+1));
    else
      update public.raid_game_state set status='victory',updated_at=now() where id=true;
      insert into public.raid_battle_events(actor_name,event_type,description)
        values ('Expedição','system','VITÓRIA! Todos os guardiões da Raid de Natal foram derrotados.');
    end if;
  end if;

  return jsonb_build_object('ok',true,'message',v_description || '.', 'damage',v_damage,'boss_hp',v_next_hp);
end;
$$;

