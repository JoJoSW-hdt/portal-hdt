import React, { useEffect, useRef, useState } from "react";
import Phaser from "phaser";
import { BeatEmUpScene } from "../game/BeatEmUpScene";
import "../game/beatEmUp.css";

export default function BeatEmUpGame({ onExit, supabase, profile }) {
  const mountRef = useRef(null);
  const saveQueue = useRef(Promise.resolve());
  const [saveStatus, setSaveStatus] = useState(profile?.id ? "Carregando salvamento..." : "Modo visitante · progresso não salvo");

  useEffect(() => {
    if (!mountRef.current) return undefined;
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: mountRef.current,
      width: 960,
      height: 540,
      backgroundColor: "#101b3b",
      pixelArt: true,
      antialias: false,
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      render: { roundPixels: true },
      scene: [BeatEmUpScene]
    });

    game.events.once(Phaser.Core.Events.READY, () => {
      const scene = game.scene.getScene("BeatEmUp");
      if (!scene) return;

      if (profile?.id && profile.status === "approved" && supabase) {
        supabase.from("war_of_time_progress")
          .select("total_xp, unlocked_characters, highest_stage")
          .eq("user_id", profile.id)
          .maybeSingle()
          .then(({ data, error }) => {
            if (error) throw error;
            if (data) scene.applySavedProgress(data.total_xp);
            setSaveStatus("Progresso sincronizado com sua conta");
          })
          .catch(() => setSaveStatus("Não foi possível carregar o salvamento"));
        scene.events.on("xp-earned", (amount) => {
          saveQueue.current = saveQueue.current.then(async () => {
            const { data, error } = await supabase.rpc("war_of_time_award_xp", { p_amount: amount });
            if (error) throw error;
            if (data) scene.applySavedProgress(data.total_xp);
            setSaveStatus("Progresso salvo na sua conta");
          }).catch(() => setSaveStatus("Falha ao salvar · EXP desta partida não foi sincronizado"));
        });
      } else {
        setSaveStatus("Modo visitante · entre em uma conta aprovada para salvar");
      }
    });

    return () => game.destroy(true);
  }, [profile?.id, profile?.status, supabase]);

  return <section className="beat-game-page">
    <div className="beat-game-heading">
      <div><span className="eyebrow">ARCADE DOS HERÓIS</span><h1>War Of Time</h1><p>Primeiro protótipo jogável · Noah, Taekwondo</p></div>
      <button className="outline-btn" onClick={onExit}>Voltar ao portal</button>
    </div>
    <div className="beat-game-frame"><div ref={mountRef} className="beat-game-canvas"/></div>
    <div className="beat-game-note"><strong>Controles:</strong> A/D ou setas para andar · W/S ou setas para mudar de profundidade · Shift para correr · Espaço para pular · J para atacar · K para especial.</div>
    <p className="beat-game-disclaimer">Salvamento: {saveStatus}. O protótipo ainda usa sprites provisórios; o progresso salvo nesta etapa é a experiência obtida ao derrotar inimigos.</p>
  </section>;
}
