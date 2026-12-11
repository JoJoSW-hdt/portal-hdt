import React, { useEffect, useState } from "react";
import { Award, Clock3, Flag, Gamepad2, Scale, ShieldX, Swords, Trophy } from "lucide-react";

const TIERS = [
  { name: "Recruta", min: 0, next: 100, color: "#9CA3AF" },
  { name: "Combatente", min: 100, next: 300, color: "#CD7F32" },
  { name: "Caçador de Elite", min: 300, next: 700, color: "#94A3B8" },
  { name: "Veterano", min: 700, next: 1400, color: "#D4AF37" },
  { name: "Especialista", min: 1400, next: 2500, color: "#22A06B" },
  { name: "Mestre", min: 2500, next: 4000, color: "#8B5CF6" },
  { name: "Lenda", min: 4000, next: null, color: "#E879F9" },
];

const CHARACTERS = {
  "1": "Deep", "2": "John", "4": "Henry", "5": "Rudolf", "6": "Louis",
  "7": "Firen", "8": "Freeze", "9": "Dennis", "10": "Woody", "11": "Davis",
  "30": "Bandit", "31": "Hunter", "32": "Mark", "33": "Jack", "34": "Sorcerer",
  "35": "Monk", "36": "Jan", "37": "Knight", "38": "Bat", "39": "Just", 
  "50": "Louis EX", "51": "Firzen", "52": "Julian",
};

function getTier(points) {
  return [...TIERS].reverse().find(tier => points >= tier.min) || TIERS[0];
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}>
      <Icon size={17} style={{ opacity: .75, flexShrink: 0 }} />
      <div style={{ minWidth: 0 }}>
        <small style={{ display: "block", opacity: .7 }}>{label}</small>
        <strong>{value}</strong>
      </div>
    </div>
  );
}

export default function OpenLF2Mastery({ memberId, supabase, refreshKey = 0, compact = false }) {
  const [mastery, setMastery] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    setLoaded(false);
    if (!memberId || !supabase) {
      setMastery(null);
      setLoaded(true);
      return () => { active = false; };
    }
    supabase.from("openlf2_mastery").select("*").eq("member_id", memberId).maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        setMastery(data || null);
        setLoaded(true);
      })
      .catch(() => {
        if (active) { setMastery(null); setLoaded(true); }
      });
    return () => { active = false; };
  }, [memberId, supabase, refreshKey]);

  if (!loaded) return null;

  const points = Number(mastery?.total_points || 0);
  const tier = getTier(points);
  const progress = tier.next ? Math.max(0, Math.min(100, ((points - tier.min) / (tier.next - tier.min)) * 100)) : 100;
  const favorite = mastery?.favorite_character ? (CHARACTERS[mastery.favorite_character] || "—") : "Ainda não definido";
  const matches = Number(mastery?.matches_played || 0);
  const hours = Math.floor(Number(mastery?.total_seconds || 0) / 3600);
  const minutes = Math.floor((Number(mastery?.total_seconds || 0) % 3600) / 60);

  return (
    <section className="panel" style={{ padding: compact ? 15 : 20, marginTop: compact ? 18 : 22 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 42, height: 42, borderRadius: 12, display: "grid", placeItems: "center", background: "var(--surface-soft, rgba(128,128,128,.12))" }}>
            <Award size={23} />
          </div>
          <div>
            <span className="eyebrow">LITTLE FIGHTER 2 · OPENLF2</span>
            <h3 style={{ margin: "3px 0 0" }}>Maestria</h3>
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <strong style={{ color: tier.color, fontSize: 18 }}>{tier.name}</strong>
          <small style={{ display: "block", opacity: .7 }}>Nível de Maestria</small>
        </div>
      </div>

      <div style={{ marginTop: 17 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline", marginBottom: 7 }}>
          <strong>{points.toLocaleString("pt-BR")} PM</strong>
          <small style={{ opacity: .7 }}>{tier.next ? `${Math.max(0, tier.next - points).toLocaleString("pt-BR")} PM para ${TIERS[TIERS.indexOf(tier) + 1].name}` : "Patamar máximo alcançado"}</small>
        </div>
        <div style={{ height: 10, borderRadius: 99, overflow: "hidden", background: "var(--surface-soft, rgba(128,128,128,.18))" }}>
          <div style={{ width: `${progress}%`, height: "100%", borderRadius: 99, background: tier.color, transition: "width .25s ease" }} />
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(115px,1fr))", gap: 15, marginTop: 18 }}>
        <Stat icon={Gamepad2} label="Partidas" value={matches.toLocaleString("pt-BR")} />
        <Stat icon={Trophy} label="Vitórias" value={Number(mastery?.wins || 0).toLocaleString("pt-BR")} />
        <Stat icon={ShieldX} label="Derrotas" value={Number(mastery?.losses || 0).toLocaleString("pt-BR")} />
        <Stat icon={Scale} label="Empates" value={Number(mastery?.draws || 0).toLocaleString("pt-BR")} />
        <Stat icon={Flag} label="Fases concluídas" value={Number(mastery?.stage_clears || 0).toLocaleString("pt-BR")} />
        <Stat icon={Clock3} label="Tempo de jogo" value={hours ? `${hours}h ${minutes}m` : `${minutes} min`} />
      </div>
      <div style={{ marginTop: 16, paddingTop: 13, borderTop: "1px solid var(--border, rgba(128,128,128,.2))", display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
          <span style={{ opacity: .75 }}>Personagem mais utilizado</span>
          <strong>{favorite}</strong>
        </div>
      {!matches && <p style={{ margin: "13px 0 0", opacity: .7, fontSize: 13 }}>Jogue partidas no portal para começar a construir sua Maestria.</p>}
    </section>
  );
}
