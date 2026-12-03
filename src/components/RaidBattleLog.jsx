import React, { useCallback, useEffect, useRef, useState } from "react";
import { ScrollText, Swords, Sparkles, HeartPulse, Shield, Zap, Clock3, Skull, Crosshair } from "lucide-react";
import "./raidBattleLog.css";

const EVENT_ICONS = {
  attack: Swords,
  weakness_found: Crosshair,
  rathian_spawned: Sparkles,
  rathian_defeated: Skull,
  boss_attack: Swords,
  defeat: Skull,
  skill: Sparkles,
  heal: HeartPulse,
  buff: Sparkles,
  debuff: Zap,
  dodge: Zap,
  defend: Shield,
  damage_taken: Shield,
  potion: HeartPulse,
  charge: Zap,
  resurrect: HeartPulse,
  boss_defeated: Swords,
  boss_unlocked: Sparkles,
  system: ScrollText,
};

function formatEventTime(value) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(value));
}

export default function RaidBattleLog({ supabase }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const endRef = useRef(null);

  const refresh = useCallback(async () => {
    if (!supabase) return;
    const { data, error: queryError } = await supabase
      .from("raid_battle_events")
      .select("id, actor_id, actor_name, event_type, description, details, created_at")
      .order("created_at", { ascending: false })
      .limit(150);

    if (queryError) {
      setError("Não foi possível carregar o registro da batalha.");
      setLoading(false);
      return;
    }

    setEvents((data || []).reverse());
    setError("");
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    refresh();
    const interval = window.setInterval(refresh, 12000);
    const channel = supabase?.channel("raid-battle-log-live")
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "raid_battle_events",
      }, refresh)
      .subscribe();

    return () => {
      window.clearInterval(interval);
      if (channel) supabase.removeChannel(channel);
    };
  }, [refresh, supabase]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [events.length]);

  return (
    <section className="raid-battle-log" aria-label="Registro automático da batalha">
      <header className="raid-battle-log-header">
        <div className="raid-battle-log-title">
          <span className="raid-battle-log-icon"><ScrollText size={18}/></span>
          <div>
            <h2>Registro da Batalha</h2>
            <p>Histórico automático de todas as ações da expedição</p>
          </div>
        </div>
        <span className="raid-battle-log-readonly"><Clock3 size={13}/> SOMENTE LEITURA</span>
      </header>

      <div className="raid-battle-log-events" aria-live="polite">
        {loading ? (
          <div className="raid-battle-log-empty">Carregando o histórico...</div>
        ) : error ? (
          <div className="raid-battle-log-empty is-error">{error}</div>
        ) : events.length === 0 ? (
          <div className="raid-battle-log-empty">
            <Swords size={27}/>
            <strong>A batalha ainda não começou</strong>
            <span>Quando os heróis realizarem ações, tudo aparecerá aqui com horário e autoria.</span>
          </div>
        ) : events.map((event) => {
          const Icon = EVENT_ICONS[event.event_type] || ScrollText;
          return (
            <article className={`raid-battle-event is-${event.event_type}`} key={event.id}>
              <span className="raid-battle-event-icon"><Icon size={14}/></span>
              <div className="raid-battle-event-content">
                <div className="raid-battle-event-meta">
                  <strong>{event.actor_name}</strong>
                  <time dateTime={event.created_at}>{formatEventTime(event.created_at)}</time>
                </div>
                <p>{event.description}</p>
              </div>
            </article>
          );
        })}
        <div ref={endRef}/>
      </div>
      <footer className="raid-battle-log-footer">
        <span><span className="raid-battle-live-dot"/> Atualização automática</span>
        <span>{events.length} {events.length === 1 ? "registro" : "registros"}</span>
      </footer>
    </section>
  );
}
