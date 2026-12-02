import React, { useCallback, useEffect, useState } from "react";
import { Clock3, Gift, LockKeyhole, Sparkles, Users, CheckCircle2 } from "lucide-react";
import "./raidPage.css";
import RaidBattleDemo from "./RaidBattleDemo";

function SantaSilhouette() {
  return <svg className="raid-santa-silhouette" viewBox="0 0 360 380" role="img" aria-label="Papai Noel em uma paisagem nevada">
    <path d="M216 112c-22-20-23-48-7-65 19-20 55-15 65 9 8 18 1 40-14 55l-5 29-36-2z" fill="#8d342d" stroke="#f4d58a" strokeWidth="5"/>
    <path d="M210 75c15 9 36 11 57 2M229 52l18 9-7 17" fill="none" stroke="#f4d58a" strokeWidth="5" strokeLinecap="round"/>
    <path d="M139 154c-23 8-39 28-44 57l-12 91c-2 17 8 29 24 29h119c17 0 26-13 22-30l-21-92c-7-29-25-48-52-55z" fill="#8d342d" stroke="#f4d58a" strokeWidth="6"/>
    <path d="M153 157l22 3 20 52-23 28-30-29z" fill="#f4d58a"/>
    <path d="M173 238l-1 90M105 286h138" stroke="#f4d58a" strokeWidth="8" strokeLinecap="round"/>
    <path d="M125 326l-12 25h-47c-8 0-10-10-3-15l29-17zM221 326l15 25h47c8 0 10-10 3-15l-31-17z" fill="#263d32" stroke="#f4d58a" strokeWidth="5"/>
    <path d="M143 88c-1-28 17-48 43-48 25 0 42 19 42 43 0 12-5 23-14 31l-8 29c-5 18-19 30-36 29-15-1-25-13-27-29l-9-17c-11-3-18-11-18-20 0-10 9-17 27-18z" fill="#f0dfc2" stroke="#f4d58a" strokeWidth="5"/>
    <path d="M133 78c-3-30 13-56 40-63 25-7 52 4 62 27-19-8-35-4-48 8-12 12-23 21-54 28z" fill="#8d342d" stroke="#f4d58a" strokeWidth="5"/>
    <path d="M128 74c29-1 51-12 67-31 10-12 22-16 37-12" fill="none" stroke="#f4d58a" strokeWidth="9" strokeLinecap="round"/>
    <circle cx="230" cy="25" r="10" fill="#f4d58a"/>
    <path d="M160 108c10 12 24 15 38 8 4 15-1 31-13 39-14-4-23-18-25-47z" fill="#fff4df"/>
    <path d="M111 185c-17 12-26 34-25 59l3 24c1 12 12 18 22 12 7-4 9-12 7-20l-2-17 24-29z" fill="#8d342d" stroke="#f4d58a" strokeWidth="5"/>
    <path d="M92 264c-12 2-18 11-15 22 3 10 13 14 23 9l13-8-2-22z" fill="#263d32" stroke="#f4d58a" strokeWidth="4"/>
    <path d="M35 301l24-47 24 47H67l20 35H29l20-35zM275 294l23-47 24 47h-16l19 34h-54l19-34z" fill="#263d32" stroke="#a9c7b4" strokeWidth="4" strokeLinejoin="round"/>
    <path d="M18 354c53-17 96-12 143-2 55 12 103 12 163-4" fill="none" stroke="#e9f3e9" strokeWidth="7" strokeLinecap="round"/>
  </svg>;
}

export default function RaidPage({ supabase, profile, onJoin }) {
  const [count, setCount] = useState(0);
  const [registered, setRegistered] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showBattleDemo, setShowBattleDemo] = useState(false);

  const refresh = useCallback(async () => {
    if (!supabase) return;
    const [{ data: total }, { data: joined }] = await Promise.all([
      supabase.rpc("raid_registration_count"),
      profile ? supabase.rpc("raid_is_registered") : Promise.resolve({ data: false }),
    ]);
    if (typeof total === "number") setCount(total);
    if (typeof joined === "boolean") setRegistered(joined);
  }, [supabase, profile]);

  useEffect(() => { refresh(); }, [refresh]);

  const toggleRegistration = async () => {
    if (!profile) { onJoin?.(); return; }
    setBusy(true);
    setError("");
    const { data, error: actionError } = await supabase.rpc(registered ? "raid_unregister" : "raid_register");
    if (actionError) setError(actionError.message || "Não foi possível atualizar sua inscrição.");
    else {
      if (typeof data === "number") setCount(data);
      setRegistered(!registered);
    }
    setBusy(false);
  };

  if (showBattleDemo) return <RaidBattleDemo onBack={() => setShowBattleDemo(false)} />;

  const goalReached = count >= 10;
  const progress = Math.min(count, 10);

  return <main className="raid-coming-soon">
    <div className="raid-snow raid-snow-one"/>
    <div className="raid-snow raid-snow-two"/>
    <div className="raid-coming-card">
      <div className="raid-kicker"><Sparkles size={14}/> EVENTO ESPECIAL · NATAL 2026</div>
      <div className="raid-santa-stage"><div className="raid-moon"/><SantaSilhouette/><span className="raid-stage-snow">✦　❄　✧　❄　✦</span></div>
      <div className="raid-lockline"><LockKeyhole size={14}/> FASE DE RECRUTAMENTO</div>
      <h1>A Raid de Natal<br/><span>está chegando!</span></h1>
      <p>Algo terrível aconteceu com os presentes do Heróis do Tempo. Reúna sua coragem e junte-se à expedição! Estamos formando o grupo antes de enfrentar os guardiões do Natal.</p>
      <button className="raid-demo-launch" onClick={() => setShowBattleDemo(true)}>⚔ TESTAR A BATALHA · MODO DEMONSTRAÇÃO</button>

      <section className="raid-registration">
        <div className="raid-registration-heading">
          <div><Users size={17}/><strong>EXPEDIÇÃO EM FORMAÇÃO</strong></div>
          <strong className="raid-registration-count">{count}/10</strong>
        </div>
        <div className="raid-progress-track"><span style={{ width: `${progress * 10}%` }}/></div>
        <p>{goalReached ? "Grupo mínimo formado! Em breve anunciaremos o início da missão." : `Precisamos de pelo menos 10 heróis para iniciar. Faltam ${10 - count}!`}</p>
        <button className={registered ? "raid-register-btn is-joined" : "raid-register-btn"} onClick={toggleRegistration} disabled={busy || goalReached && !registered}>
          {busy ? "Atualizando..." : registered ? <><CheckCircle2 size={16}/> INSCRIÇÃO CONFIRMADA · CANCELAR</> : profile ? "QUERO PARTICIPAR DA RAID" : "ENTRAR NO PORTAL E PARTICIPAR"}
        </button>
        {error && <small className="raid-registration-error">{error}</small>}
        {!profile && <small className="raid-registration-hint">Entre na sua conta para confirmar sua participação.</small>}
      </section>

      <div className="raid-coming-meta">
        <div><Clock3 size={17}/><span><strong>COMBATE BLOQUEADO</strong><small>Começa após 10 inscrições</small></span></div>
        <div><Gift size={18}/><span><strong>UMA MISSÃO COLETIVA</strong><small>O Natal depende de todos nós</small></span></div>
      </div>
      <div className="raid-seal">HERÓIS DO TEMPO <span>✦</span> NATAL 2026</div>
    </div>
  </main>;
}