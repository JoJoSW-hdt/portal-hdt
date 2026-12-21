import React, { useEffect, useRef } from "react";
import Phaser from "phaser";
import { BeatEmUpScene } from "../game/BeatEmUpScene";
import "../game/beatEmUp.css";

export default function BeatEmUpGame({ profile, onExit }) {
  const mountRef = useRef(null);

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
    return () => game.destroy(true);
  }, []);

  return <section className="beat-game-page">
    <div className="beat-game-heading">
      <div><span className="eyebrow">ARCADE DOS HERÓIS</span><h1>Heróis do Tempo: Beat 'em Up</h1><p>Primeiro protótipo jogável · Noah, Taekwondo</p></div>
      <button className="outline-btn" onClick={onExit}>Voltar ao portal</button>
    </div>
    <div className="beat-game-frame"><div ref={mountRef} className="beat-game-canvas"/></div>
    <div className="beat-game-note"><strong>Controles:</strong> A/D ou setas para andar · W/S ou setas para mudar de profundidade · Shift para correr · Espaço para pular · J para atacar · K para especial.</div>
    <p className="beat-game-disclaimer">Protótipo de mecânicas: os sprites provisórios serão substituídos pelo sprite sheet definitivo do Noah. O progresso desta arena ainda não é salvo na conta.</p>
  </section>;
}
