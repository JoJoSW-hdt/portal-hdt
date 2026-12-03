create or replace function private.advance_raid_day(p_today date)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_state public.raid_game_state%rowtype;
  v_boss public.raid_boss_progress%rowtype;
  v_player record;
  v_day date;
  v_damage integer;
  v_dodged boolean;
  v_boss_attack integer;
  v_revived integer;
begin
  select * into v_state
  from public.raid_game_state
  where id = true
  for update;

  if not found or v_state.status <> 'active' then
    return;
  end if;

  if p_today > date '2026-12-31' then
    update public.raid_game_state
      set status = 'expired', updated_at = now()
      where id = true;
    insert into public.raid_battle_events(actor_name,event_type,description)
      values ('Expedição','system','O prazo da Raid terminou. A expedição foi encerrada sem concluir todos os guardiões.');
    return;
  end if;

  if p_today <= v_state.cycle_date then
    return;
  end if;

  for v_day in
    select gs::date
    from generate_series(v_state.cycle_date + 1, p_today, interval '1 day') as gs
  loop
    if v_day > date '2026-12-31' then
      update public.raid_game_state set status='expired', updated_at=now() where id=true;
      exit;
    end if;

    select * into v_boss
    from public.raid_boss_progress
    where boss_index = v_state.active_boss and defeated_at is null;

    if found then
      v_boss_attack := case v_boss.boss_index
        when 1 then 105 when 2 then 125 when 3 then 145 else 165 end;

      for v_player in
        select rp.user_id, rp.class_key, rp.hp, rp.max_hp, rp.guarded_until,
               p.display_name
        from public.raid_players rp
        join public.raid_registrations rr on rr.user_id = rp.user_id
        join public.profiles p on p.id = rp.user_id
        where p.status = 'approved' and rp.hp > 0
      loop
        v_dodged := false;
        v_damage := v_boss_attack;

        if v_player.class_key = 'hunter' and random() < 0.30 then
          v_dodged := true;
          v_damage := 0;
        elsif v_player.class_key = 'knight' then
          if v_player.guarded_until = v_day - 1 then
            v_damage := greatest(1, round(v_damage * 0.30)::integer);
          else
            v_damage := greatest(1, round(v_damage * 0.55)::integer);
          end if;
        end if;

        if v_dodged then
          insert into public.raid_battle_events(actor_id,actor_name,event_type,description,details)
          values (v_player.user_id,v_player.display_name,'dodge',
            v_player.display_name || ' esquivou completamente do ataque de ' || v_boss.boss_name || '!',
            jsonb_build_object('boss',v_boss.boss_name,'cycle_date',v_day));
        else
          update public.raid_players
            set hp = greatest(0,hp-v_damage), updated_at=now()
            where user_id = v_player.user_id;

          insert into public.raid_battle_events(actor_name,event_type,description,details)
          values (v_boss.boss_name,'boss_attack',
            v_boss.boss_name || ' atacou ' || v_player.display_name || ' e causou ' || v_damage || ' de dano.',
            jsonb_build_object('target_id',v_player.user_id,'damage',v_damage,'cycle_date',v_day));
        end if;
      end loop;

      -- Prevent a permanent soft-lock if the entire expedition is defeated.
      if not exists (
        select 1 from public.raid_players rp
        join public.raid_registrations rr on rr.user_id=rp.user_id
        join public.profiles p on p.id=rp.user_id
        where p.status='approved' and rp.hp>0
      ) then
        update public.raid_players
          set hp=greatest(1,round(max_hp*0.25)::integer),updated_at=now()
          where hp=0 and user_id in (select user_id from public.raid_registrations);
        get diagnostics v_revived = row_count;
        if v_revived > 0 then
          insert into public.raid_battle_events(actor_name,event_type,description,details)
          values ('Expedição','system',
            'A expedição inteira caiu, mas os heróis conseguiram recuar e se recuperar com 25% do HP.',
            jsonb_build_object('recovered_heroes',v_revived,'recovery_percent',25,'cycle_date',v_day));
        end if;
      end if;
    end if;

    update public.raid_players
      set actions_used = 0, action_date = v_day, guarded_until = null, updated_at=now()
      where action_date < v_day;

    update public.raid_game_state
      set cycle_date = v_day,
          group_buff_until = case when group_buff_until < v_day then null else group_buff_until end,
          updated_at = now()
      where id = true;
  end loop;
end;
$$;


create table if not exists public.raid_reward_eligibility (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  eligible_at timestamptz not null default now(),
  reward_status text not null default 'pending' check (reward_status in ('pending','granted'))
);
alter table public.raid_reward_eligibility enable row level security;
revoke all on public.raid_reward_eligibility from anon, authenticated;

create or replace function private.capture_raid_victory_rewards()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status <> 'victory' and new.status = 'victory' then
    insert into public.raid_reward_eligibility(user_id)
      select user_id from public.raid_players
      on conflict (user_id) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function private.capture_raid_victory_rewards() from public, anon, authenticated;
drop trigger if exists raid_capture_victory_rewards on public.raid_game_state;
create trigger raid_capture_victory_rewards
after update of status on public.raid_game_state
for each row
when (old.status is distinct from new.status)
execute function private.capture_raid_victory_rewards();
