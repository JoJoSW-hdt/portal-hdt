import React, { useEffect, useRef, useState } from "react";
import Phaser from "phaser";
import { BeatEmUpScene } from "../game/BeatEmUpScene";
import "../game/beatEmUp.css";

const CONTROL_PRESETS = {
  wasd: { left: "A", right: "D", up: "W", down: "S", jump: "SPACE", attack: "J", special: "K", run: "SHIFT", label: "WASD + J/K" },
  arrows: { left: "LEFT", right: "RIGHT", up: "UP", down: "DOWN", jump: "SPACE", attack: "Z", special: "X", run: "SHIFT", label: "Setas + Z/X" }
};

export default function BeatEmUpGame({ onExit, supabase, profile }) {
  const mountRef = useRef(null);
  const saveQueue = useRef(Promise.resolve());
  const [screen, setScreen] = useState("title");
  const [controlPreset, setControlPreset] = useState("wasd");
  const [selectedCharacter, setSelectedCharacter] = useState("noah");
  const [saveStatus, setSaveStatus] = useState(profile?.id ? "Carregamento pendente" : "Modo visitante · progresso não salvo");

  useEffect(() => {
    if (screen !== "playing" || !mountRef.current) return undefined;
    const scene = new BeatEmUpScene();
    scene.controlMap = CONTROL_PRESETS[controlPreset];
    scene.characterId = selectedCharacter;
    const game = new Phaser.Game({
      type: Phaser.AUTO, parent: mountRef.current, width: 960, height: 540,
      backgroundColor: "#101b3b", pixelArt: true, antialias: false,
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      render: { roundPixels: true }, scene: [scene]
    });

    game.events.once(Phaser.Core.Events.READY, () => {
      const activeScene = game.scene.getScene("BeatEmUp");
      if (!activeScene) return;
      if (profile?.id && profile.status === "approved" && supabase) {
        supabase.from("war_of_time_progress").select("total_xp, unlocked_characters, highest_stage")
          .eq("user_id", profile.id).maybeSingle()
          .then(({ data, error }) => {
            if (error) throw error;
            if (data) activeScene.applySavedProgress(data.total_xp);
            setSaveStatus("Progresso sincronizado com sua conta");
          }).catch(() => setSaveStatus("Não foi possível carregar o salvamento"));
        activeScene.onXpEarned = (amount) => {
          saveQueue.current = saveQueue.current.then(async () => {
            const { data, error } = await supabase.rpc("war_of_time_award_xp", { p_amount: amount });
            if (error) throw error;
            if (data) activeScene.applySavedProgress(data.total_xp);
            setSaveStatus("Progresso salvo na sua conta");
          }).catch(() => setSaveStatus("Falha ao sincronizar EXP"));
        };
      } else setSaveStatus("Modo visitante · entre em uma conta aprovada para salvar");
    });
    return () => game.destroy(true);
  }, [screen, controlPreset, selectedCharacter, profile?.id, profile?.status, supabase]);

  if (screen === "title") return <section className="beat-game-page beat-title-screen">
    <button className="outline-btn beat-exit" onClick={onExit}>← Voltar ao portal</button>
    <div className="beat-title-panel">
      <span className="eyebrow">ARCADE DOS HERÓIS APRESENTA</span>
      <div className="beat-logo-mark">W<span>O</span>T</div>
      <h1>WAR OF TIME</h1>
      <p>Uma nova batalha começa. O tempo está em suas mãos.</p>
      <div className="beat-title-actions">
        <button className="beat-primary-btn" onClick={() => setScreen("characters")}>JOGAR</button>
        <button className="beat-secondary-btn" onClick={() => setScreen("controls")}>COMANDOS</button>
      </div>
      <small>BEAT 'EM UP · HERÓIS DO TEMPO</small>
    </div>
  </section>;

  if (screen === "controls") return <section className="beat-game-page beat-menu-page">
    <div className="beat-menu-top"><span className="eyebrow">WAR OF TIME / CONFIGURAÇÕES</span><button className="outline-btn" onClick={() => setScreen("title")}>← Voltar</button></div>
    <h1>Comandos</h1><p className="beat-muted">Escolha o esquema de teclado que prefere usar durante a partida.</p>
    <div className="beat-control-options">
      <button className={controlPreset === "wasd" ? "beat-control-card selected" : "beat-control-card"} onClick={() => setControlPreset("wasd")}><strong>Esquema clássico</strong><span className="beat-key-row">W A S D</span><small>Movimento · J atacar · K especial</small></button>
      <button className={controlPreset === "arrows" ? "beat-control-card selected" : "beat-control-card"} onClick={() => setControlPreset("arrows")}><strong>Esquema alternativo</strong><span className="beat-key-row">↑ ← ↓ →</span><small>Movimento · Z atacar · X especial</small></button>
    </div>
    <div className="beat-command-list"><span><b>ESPAÇO</b> Pular</span><span><b>SHIFT</b> Correr</span><span><b>J / Z</b> Ataque normal</span><span><b>K / X</b> Golpe especial</span></div>
    <button className="beat-primary-btn" onClick={() => setScreen("title")}>SALVAR E VOLTAR</button>
  </section>;

  if (screen === "characters") return <section className="beat-game-page beat-menu-page">
    <div className="beat-menu-top"><span className="eyebrow">WAR OF TIME / SELEÇÃO</span><button className="outline-btn" onClick={() => setScreen("title")}>← Menu principal</button></div>
    <h1>Escolha seu lutador</h1><p className="beat-muted">Cada herói terá seu próprio estilo de combate e progressão.</p>
    <div className="beat-character-grid">
      <button className={selectedCharacter === "noah" ? "beat-character-card selected" : "beat-character-card"} onClick={() => setSelectedCharacter("noah")}>
        <div className="beat-character-art noah-art"><span>拳</span></div><div className="beat-character-info"><strong>NOAH</strong><span>Taekwondo · Lutador</span><small>Equilibrado · Combate corpo a corpo</small><em>DISPONÍVEL</em></div>
      </button>
      <div className="beat-character-card locked"><div className="beat-character-art locked-art">?</div><div className="beat-character-info"><strong>???</strong><span>Personagem bloqueado</span><small>Novos heróis serão adicionados</small><em>EM BREVE</em></div></div>
      <div className="beat-character-card locked"><div className="beat-character-art locked-art">?</div><div className="beat-character-info"><strong>???</strong><span>Personagem bloqueado</span><small>Novos heróis serão adicionados</small><em>EM BREVE</em></div></div>
    </div>
    <div className="beat-character-footer"><span>Selecionado: <b>{selectedCharacter === "noah" ? "Noah" : "—"}</b></span><button className="beat-primary-btn" disabled={!selectedCharacter} onClick={() => setScreen("playing")}>CONFIRMAR E JOGAR</button></div>
  </section>;

  return <section className="beat-game-page">
    <div className="beat-game-heading"><div><span className="eyebrow">ARCADE DOS HERÓIS</span><h1>War Of Time</h1><p>{selectedCharacter === "noah" ? "Noah · Taekwondo" : "Lutador selecionado"}</p></div><button className="outline-btn" onClick={() => setScreen("characters")}>Trocar personagem</button></div>
    <div className="beat-game-frame"><div ref={mountRef} className="beat-game-canvas"/></div>
    <div className="beat-game-note"><strong>Comandos ({CONTROL_PRESETS[controlPreset].label}):</strong> {controlPreset === "wasd" ? "W/A/S/D mover · J atacar · K especial" : "Setas mover · Z atacar · X especial"} · Shift correr · Espaço pular.</div>
    <p className="beat-game-disclaimer">Salvamento: {saveStatus}. O protótipo ainda usa sprites provisórios.</p>
  </section>;
}
