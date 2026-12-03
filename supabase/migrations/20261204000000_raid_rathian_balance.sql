alter table public.raid_game_state
  alter column rathian_hp set default 2000,
  alter column rathian_max_hp set default 2000;

update public.raid_game_state
set rathian_hp=2000,rathian_max_hp=2000
where id=true and rathian_spawned=false and rathian_defeated_at is null;

do $migration$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  v_def := pg_get_functiondef('public.raid_perform_action(text,text,integer,text)'::regprocedure);

  v_old := '    if v_player.wizard_charge_element = any(v_boss.weaknesses) then v_weakness := 2.0; end if;';
  v_new := '    if (p_target=''rathian'' and v_player.wizard_charge_element=''fire'')
       or (p_target<>''rathian'' and v_player.wizard_charge_element = any(v_boss.weaknesses)) then
      v_weakness := 2.0;
    end if;';
  if position(v_old in v_def)=0 then raise exception 'Wizard weakness calculation not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := '     and v_next_hp<=round(v_boss.max_hp*0.30)
     and not v_state.rathian_spawned then';
  v_new := '     and v_next_hp<=round(v_boss.max_hp*0.20)
     and not v_state.rathian_spawned then';
  if position(v_old in v_def)=0 then raise exception 'Rathian spawn threshold not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := '      set rathian_spawned=true,rathian_hp=3000,rathian_max_hp=3000,updated_at=now()';
  v_new := '      set rathian_spawned=true,rathian_hp=2000,rathian_max_hp=2000,updated_at=now()';
  if position(v_old in v_def)=0 then raise exception 'Rathian HP initialization not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := '      ''A Rathalos chegou a 30% de HP! Rathian apareceu ao lado dele. Escolham qual dos dois será o próximo alvo.'',
      jsonb_build_object(''rathian_max_hp'',3000,''spawn_threshold_percent'',30));';
  v_new := '      ''A Rathalos chegou a 20% de HP! Rathian apareceu ao lado dele. Escolham qual dos dois será o próximo alvo.'',
      jsonb_build_object(''rathian_max_hp'',2000,''spawn_threshold_percent'',20,''weaknesses'',jsonb_build_array(''fire'')));';
  if position(v_old in v_def)=0 then raise exception 'Rathian spawn event text not found.'; end if;
  v_def := replace(v_def,v_old,v_new);

  execute v_def;
end
$migration$;

create or replace function public.raid_game_state()
returns jsonb
language plpgsql
security definer
set search_path=public
as $function$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_state public.raid_game_state%rowtype;
  v_boss public.raid_boss_progress%rowtype;
  v_player public.raid_players%rowtype;
  v_has_player boolean := false;
  v_limit integer := 0;
  v_player_json jsonb := null;
  v_boss_json jsonb := null;
  v_rathian_json jsonb := null;
  v_party jsonb;
  v_roster jsonb;
begin
  if v_uid is null or not private.is_raid_chat_participant() then
    raise exception 'Inscreva-se na Raid para acessar a expedição.';
  end if;

  perform private.advance_raid_day(v_today);
  select * into v_state from public.raid_game_state where id=true;
  select * into v_boss from public.raid_boss_progress where boss_index=v_state.active_boss;

  if found then
    v_boss_json := jsonb_build_object(
      'index',v_boss.boss_index,'name',v_boss.boss_name,'weaknesses',v_boss.weaknesses,
      'hp',v_boss.hp,'max_hp',v_boss.max_hp,'defeated',v_boss.defeated_at is not null,
      'art_url',v_boss.art_url
    );
  end if;

  if v_state.rathian_spawned and v_state.rathian_hp>0
     and v_state.rathian_defeated_at is null and v_state.active_boss=1 then
    v_rathian_json := jsonb_build_object(
      'name','Rathian','hp',v_state.rathian_hp,'max_hp',v_state.rathian_max_hp,
      'weaknesses',jsonb_build_array('fire'),
      'art_url','/assets/raid/bosses/MH4U_Rathian.png'
    );
  end if;

  if v_state.next_boss_available_on is not null and v_state.next_boss_available_on>v_today then
    v_boss_json := null;
  end if;

  select * into v_player from public.raid_players where user_id=v_uid;
  v_has_player := found;
  if v_has_player then
    v_limit := case v_player.class_key when 'knight' then 2 when 'wizard' then 4 else 3 end;
    v_player_json := jsonb_build_object(
      'class_key',v_player.class_key,'hp',v_player.hp,'max_hp',v_player.max_hp,
      'potions_remaining',v_player.potions_remaining,
      'actions_per_day',v_limit,
      'actions_used',case when v_player.action_date=v_today then v_player.actions_used else 0 end,
      'actions_remaining',greatest(0,v_limit-case when v_player.action_date=v_today then v_player.actions_used else 0 end),
      'wizard_charge_element',v_player.wizard_charge_element,
      'wizard_charge_target',v_player.wizard_charge_target,
      'wizard_charge_progress',v_player.wizard_charge_progress,
      'defeated',v_player.hp=0
    );
  end if;

  select coalesce(jsonb_object_agg(class_key,member_count),'{}'::jsonb)
    into v_party from (
      select class_key,count(*)::integer member_count from public.raid_players group by class_key
    ) q;

  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id',rp.user_id,'name',p.display_name,'class_key',rp.class_key,
    'hp',rp.hp,'max_hp',rp.max_hp,'defeated',rp.hp=0
  ) order by p.display_name),'[]'::jsonb)
    into v_roster
    from public.raid_players rp
    join public.raid_registrations rr on rr.user_id=rp.user_id
    join public.profiles p on p.id=rp.user_id and p.status='approved';

  return jsonb_build_object(
    'status',v_state.status,'cycle_date',v_state.cycle_date,
    'deadline','2026-12-31','group_buff_active',v_state.group_buff_until is not null and v_state.group_buff_until>=v_today,'group_defense_active',v_state.group_defense_until is not null and v_state.group_defense_until>=v_today,
    'boss',v_boss_json,'rathian',v_rathian_json,
    'rathian_defeated',v_state.rathian_defeated_at is not null,
    'rathalos_damage_multiplier',v_state.rathalos_damage_multiplier,
    'resting',v_state.next_boss_available_on is not null and v_state.next_boss_available_on>v_today,
    'next_boss_available_on',v_state.next_boss_available_on,
    'player',v_player_json,'has_character',v_has_player,
    'party',v_party,'roster',v_roster
  );
end;
$function$;

revoke all on function public.raid_game_state() from public,anon;
grant execute on function public.raid_game_state() to authenticated,service_role;
