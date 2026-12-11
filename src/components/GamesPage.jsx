import React, { useEffect, useRef, useState } from "react";
import { Gamepad2, Maximize2 } from "lucide-react";
import OpenLF2Mastery from "./OpenLF2Mastery";

const openLf2Url = "/openlf2/index.html?portal=1";
const allowedModes = new Set(["versus", "stage", "battle", "championship", "team_championship"]);
const allowedResults = new Set(["victory", "defeat", "draw"]);

function validMatch(payload) {
  return payload && typeof payload === "object"
    && allowedModes.has(payload.mode)
    && Number.isInteger(payload.difficulty) && [-1, 0, 1, 2].includes(payload.difficulty)
    && allowedResults.has(payload.result)
    && Number.isInteger(payload.duration_seconds) && payload.duration_seconds >= 0 && payload.duration_seconds <= 21600
    && Number.isInteger(payload.stage_level) && payload.stage_level >= 0 && payload.stage_level <= 50
    && Array.isArray(payload.characters) && payload.characters.length >= 1 && payload.characters.length <= 8
    && payload.characters.every(id => typeof id === "string" && /^\\d{1,3}$/.test(id));
}

export default function GamesPage({ profile, supabase }) {
  const frameRef = useRef(null);
  const savingRef = useRef(false);
  const [status, setStatus] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    function receiveMatch(event) {
      if (event.origin !== window.location.origin || event.source !== frameRef.current?.contentWindow) return;
      if (event.data?.type !== "hdt:openlf2:match-finished" || !validMatch(event.data.payload)) return;
      if (!profile?.id || profile.status !== "approved" || !supabase || savingRef.current) return;

      const match = event.data.payload;
      savingRef.current = true;
      setStatus("Registrando sua partida na Maestria...");
      supabase.rpc("record_openlf2_match", {
        p_event_id: crypto.randomUUID(),
        p_mode: match.mode,
        p_difficulty: match.difficulty,
        p_result: match.result,
        p_duration_seconds: match.duration_seconds,
        p_characters: match.characters,
        p_stage_level: match.stage_level,
      }).then(({ error }) => {
        if (error) throw error;
        setStatus("Partida registrada! Sua Maestria foi atualizada.");
        setRefreshKey(value => value + 1);
      }).catch(error => {
        setStatus(error?.message || "Não foi possível registrar esta partida. Seu jogo não foi afetado.");
      }).finally(() => { savingRef.current = false; });
    }

    window.addEventListener("message", receiveMatch);
    return () => window.removeEventListener("message", receiveMatch);
  }, [profile?.id, profile?.status, supabase]);

  return (
    <section className="public-profile-view">
      <div className="public-section-head">
        <div>
          <span className="eyebrow">ÁREA EXCLUSIVA PARA MEMBROS</span>
          <h2>Jogos</h2>
          <p>Jogue, evolua e acompanhe sua Maestria no Heróis do Tempo.</p>
        </div>
      </div>

      <div style={{ maxWidth: 1180, margin: "0 auto 22px" }}>
        <OpenLF2Mastery memberId={profile?.id} supabase={supabase} refreshKey={refreshKey} />
      </div>

      <article className="panel" style={{ maxWidth: 1180, margin: "0 auto 24px", padding: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", marginBottom: 16 }}>
          <div style={{ width: 54, height: 54, borderRadius: 14, display: "grid", placeItems: "center", background: "var(--surface-soft, rgba(128,128,128,.12))" }}>
            <Gamepad2 size={30}/>
          </div>
          <div style={{ flex: 1, minWidth: 180 }}>
            <span className="eyebrow">JOGO COM PROGRESSÃO</span>
            <h3 style={{ margin: "5px 0" }}>Little Fighter 2 · OpenLF2</h3>
            <p style={{ margin: 0 }}>As partidas offline elegíveis são registradas automaticamente na sua conta.</p>
          </div>
          <button className="outline-btn" type="button" onClick={() => frameRef.current?.requestFullscreen?.()} style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <Maximize2 size={16}/> Tela cheia
          </button>
        </div>
        {status && <div className="global-notice" role="status" style={{ marginBottom: 14 }}>{status}</div>}
        <iframe
          ref={frameRef}
          title="Little Fighter 2 · OpenLF2"
          src={openLf2Url}
          allow="fullscreen; autoplay; gamepad"
          allowFullScreen
          style={{ display: "block", width: "100%", height: "min(78vh, 760px)", minHeight: 520, border: "1px solid var(--border, rgba(128,128,128,.25))", borderRadius: 12, background: "#080b12" }}
        />
        <p style={{ fontSize: 12, opacity: .65, margin: "10px 0 0" }}>
          O histórico de Maestria é vinculado à sua conta. Partidas online e replays não entram na contagem nesta primeira versão.
        </p>
      </article>

      <article className="panel" style={{ maxWidth: 1180, margin: "0 auto", padding: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
          <div style={{ width: 52, height: 52, borderRadius: 12, display: "grid", placeItems: "center", background: "var(--surface-soft, rgba(128,128,128,.12))" }}>
            <Gamepad2 size={28}/>
          </div>
          <div style={{ flex: 1, minWidth: 180 }}>
            <span className="eyebrow">OUTRO JOGO</span>
            <h3 style={{ margin: "5px 0" }}>Ragnarok Battle Offline (RBO)</h3>
            <p style={{ margin: 0 }}>Acesse a versão de navegador disponibilizada pelo projeto DORI DORI.</p>
          </div>
          <a className="primary-btn" href="https://play.kembara.io/" target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 8, textDecoration: "none" }}>
            Jogar RBO
          </a>
        </div>
      </article>
    </section>
  );
}
