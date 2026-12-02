import React from "react";
import { Clock3, Gift, LockKeyhole, Sparkles } from "lucide-react";
import "./raidPage.css";

function SantaSilhouette() {
  return <svg className="raid-santa-silhouette" viewBox="0 0 300 340" role="img" aria-label="Silhueta do Papai Noel">
    <path fill="currentColor" d="M78 113c-4-19 2-42 18-61 17-20 39-29 60-28-7 11-11 23-9 34 2 12 12 18 25 14 12-4 17-16 13-30 22 9 39 28 47 51 7 19 8 39 3 56l-27 5-10-20-26 13-22-16-29 19-22-15-13 20-20-8c-1-12 3-23 12-34z"/>
    <path fill="currentColor" d="M87 118c-20-5-38 5-47 22-8 15-7 31 4 41 12 11 29 9 43-2l20-19-20-42zM103 148c-27 7-47 27-51 53-4 22 6 43 24 55-12 22-17 45-15 69h157c3-27-3-52-18-74 22-17 31-42 24-65-7-25-29-42-56-44l-65 6z"/>
    <path fill="currentColor" d="M103 111c13-11 28-16 45-15 23 1 41 13 52 33l-15 20c-15-10-32-13-49-8-14 4-26 12-36 25l-18-19c4-14 11-26 21-36z"/>
    <path fill="currentColor" d="M65 248c-16-10-28-9-39 2-8 9-10 21-4 31 6 11 18 15 33 12l21-6-11-39zM224 249c16-11 29-10 40 1 9 9 11 21 5 32-6 11-18 15-33 12l-22-6 10-39z"/>
    <path fill="currentColor" d="M83 314h60l-3 18H75l8-18zm75 0h60l8 18h-65l-3-18z"/>
    <path fill="currentColor" d="M45 72c8-18 23-31 43-38 10-4 21-6 31-5-15 11-23 25-25 41-2 15 4 27 17 35-29 0-53-11-66-33z"/>
  </svg>;
}

export default function RaidPage() {
  return <main className="raid-coming-soon">
    <div className="raid-snow raid-snow-one"/>
    <div className="raid-snow raid-snow-two"/>
    <div className="raid-coming-card">
      <div className="raid-kicker"><Sparkles size={14}/> EVENTO ESPECIAL · NATAL 2026</div>
      <div className="raid-santa-stage"><div className="raid-moon"/><SantaSilhouette/><span className="raid-stage-snow">✦　❄　✧　❄　✦</span></div>
      <div className="raid-lockline"><LockKeyhole size={14}/> PREPARANDO A EXPEDIÇÃO</div>
      <h1>A Raid de Natal<br/><span>está chegando!</span></h1>
      <p>Algo terrível aconteceu com os presentes do Heróis do Tempo. Reúna sua coragem… em breve, a comunidade terá uma missão para cumprir.</p>
      <div className="raid-coming-meta">
        <div><Clock3 size={17}/><span><strong>EM BREVE</strong><small>A data será anunciada</small></span></div>
        <div><Gift size={18}/><span><strong>UMA MISSÃO COLETIVA</strong><small>O Natal depende de todos nós</small></span></div>
      </div>
      <div className="raid-seal">HERÓIS DO TEMPO <span>✦</span> NATAL 2026</div>
    </div>
  </main>;
}
