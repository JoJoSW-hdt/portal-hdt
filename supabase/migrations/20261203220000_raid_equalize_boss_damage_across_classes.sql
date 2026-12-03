do $migration$
declare
  v_action text;
  v_daily text;
  v_old text;
  v_new text;
begin
  -- A Knight no longer has a passive 50% reduction when personally targeted.
  -- Shared boss damage is the same for every class; interception remains a
  -- separate 30% chance and still deals half damage to the protecting Knight.
  v_action := pg_get_functiondef('public.raid_perform_action(text,text,integer)'::regprocedure);
  v_old := $old$      else
        -- The Knight's own passive also halves damage when he is the target.
        v_counter_damage := greatest(1,round(v_counter_damage*0.50)::integer);
      end if;$old$;
  v_new := '      end if;';
  if position(v_old in v_action)=0 then
    raise exception 'Não foi possível localizar a redução passiva de dano do Cavaleiro nos contra-ataques imediatos.';
  end if;
  v_action := replace(v_action,v_old,v_new);
  execute v_action;

  -- Keep half damage only when the Knight intercepts an ally's attack, or
  -- when his active defensive stance protects him from the daily special.
  v_daily := pg_get_functiondef('private.advance_raid_day(date)'::regprocedure);
  v_old := $old$        elsif v_player.class_key='knight' then
          if v_intercepted then
            v_damage := greatest(1,round(v_damage*0.50)::integer);
          elsif v_player.guarded_until=v_day-1 then
            v_damage := greatest(1,round(v_damage*0.30)::integer);
          else
            v_damage := greatest(1,round(v_damage*0.50)::integer);
          end if;
        end if;$old$;
  v_new := $new$        elsif v_player.class_key='knight' and v_intercepted then
          v_damage := greatest(1,round(v_damage*0.50)::integer);
        elsif v_player.class_key='knight' and v_player.guarded_until=v_day-1 then
          v_damage := greatest(1,round(v_damage*0.30)::integer);
        end if;$new$;
  if position(v_old in v_daily)=0 then
    raise exception 'Não foi possível localizar a redução passiva de dano do Cavaleiro no golpe especial diário.';
  end if;
  v_daily := replace(v_daily,v_old,v_new);
  execute v_daily;
end
$migration$;
