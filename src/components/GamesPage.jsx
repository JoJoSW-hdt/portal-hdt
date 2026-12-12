import React, { useEffect, useRef, useState } from "react";
import { Gamepad2, Maximize2 } from "lucide-react";
import OpenLF2Mastery from "./OpenLF2Mastery";

const openLf2Url = "/openlf2/index.html?portal=1";
const allowedModes = new Set(["versus", "stage", "battle", "championship", "team_championship"]);
const allowedResults = new Set(["victory", "defeat", "draw"]);

function matchValidationError(payload) {
  if (!payload || typeof payload !== "object") return "O jogo enviou um evento sem dados.";
  if (!allowedModes.has(payload.mode)) return `Modo inválido: ${String(payload.mode)}.`;
  if (!Number.isInteger(payload.difficulty) || ![-1, 0, 1, 2].includes(payload.difficulty)) return `Dificuldade inválida: ${String(payload.difficulty)}.`;
  if (!allowedResults.has(payload.result)) return `Resultado inválido: ${String(payload.result)}.`;
  if (!Number.isInteger(payload.duration_seconds) || payload.duration_seconds < 0 || payload.duration_seconds > 21600) return "Duração da partida inválida.";
  if (!Number.isInteger(payload.stage_level) || payload.stage_level < 0 || payload.stage_level > 50) return `Fase inválida: ${String(payload.stage_level)}.`;
  if (!Array.isArray(payload.characters) || payload.characters.length < 1 || payload.characters.length > 8) return "O jogo não informou os personagens da partida.";
  if (!payload.characters.every(id => typeof id === "string" && /^\\d{1,3}$/.test(id))) return "A lista de personagens veio em formato inválido.";
  return "";
}

export default function GamesPage({ profile, supabase }) {
  const frameRef = useRef(null);
  const savingRef = useRef(false);
  const [status, setStatus] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    function receiveMatch(event) {
      // A origem é validada pelo próprio contexto do iframe; manter a referência exata
      // da janela evita aceitar mensagens de outras páginas.
      if (event.source !== frameRef.current?.contentWindow) return;
      if (event.data?.type !== "hdt:openlf2:match-finished") return;

      const match = event.data.payload;
      console.info("[OpenLF2] Evento de partida recebido:", match);
      const validationError = matchValidationError(match);
      if (validationError) {
        console.error("[OpenLF2] Evento rejeitado:", validationError, match);
        setStatus(`Partida detectada, mas não registrada: ${validationError}`);
        return;
      }
      if (!profile?.id || profile.status !== "approved" || !supabase) {
        setStatus("Partida detectada, mas é necessário estar conectado com uma conta aprovada para registrar a Maestria.");
        return;
      }
      if (savingRef.current) {
        setStatus("Sua partida já está sendo registrada. Aguarde um instante.");
        return;
      }

      savingRef.current = true;
      setStatus(`Partida detectada (${match.result}). Registrando sua Maestria...`);
      const eventId = globalThis.crypto?.randomUUID?.()
        || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      supabase.rpc("record_openlf2_match", {
        p_event_id: eventId,
        p_mode: match.mode,
        p_difficulty: match.difficulty,
        p_result: match.result,
        p_duration_seconds: match.duration_seconds,
        p_characters: match.characters,
        p_stage_level: match.stage_level,
      }).then(({ data, error }) => {
        if (error) throw error;
        console.info("[OpenLF2] Partida registrada no Supabase:", data);
        setStatus(match.result === "defeat"
          ? "Derrota registrada! Você recebeu 5 PM líquidos."
          : "Partida registrada! Sua Maestria foi atualizada.");
        setRefreshKey(value => value + 1);
      }).catch(error => {
        console.error("[OpenLF2] Falha ao registrar partida:", error);
        setStatus(error?.message || "O jogo detectou a partida, mas não foi possível registrá-la no portal.");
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

    </section>
  );
}
