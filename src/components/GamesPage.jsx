import React from "react";
import { Gamepad2, ExternalLink } from "lucide-react";

export default function GamesPage() {
  return (
    <section className="public-profile-view">
      <div className="public-section-head">
        <div>
          <span className="eyebrow">ÁREA EXCLUSIVA PARA MEMBROS</span>
          <h2>Jogos</h2>
          <p>Uma seleção de jogos para aproveitar e jogar junto com a comunidade.</p>
        </div>
      </div>
      <article className="panel" style={{maxWidth: 760, margin: "0 auto", padding: 24}}>
        <div style={{display:"flex", alignItems:"center", gap:16, flexWrap:"wrap"}}>
          <div style={{width:64,height:64,borderRadius:14,display:"grid",placeItems:"center",background:"var(--surface-soft, rgba(128,128,128,.12))"}}>
            <Gamepad2 size={34}/>
          </div>
          <div style={{flex:1,minWidth:180}}>
            <span className="eyebrow">JOGO DISPONÍVEL</span>
            <h3 style={{margin:"5px 0"}}>Ragnarok Battle Offline (RBO)</h3>
            <p style={{margin:0}}>Acesse a experiência do RBO executada pelo navegador no projeto DORI DORI.</p>
          </div>
        </div>
        <a className="primary-btn" href="https://play.kembara.io/" target="_blank" rel="noopener noreferrer" style={{display:"inline-flex",alignItems:"center",gap:8,marginTop:22,textDecoration:"none"}}>
          Jogar RBO <ExternalLink size={16}/>
        </a>
        <p style={{fontSize:12,opacity:.72,marginTop:14}}>O jogo é hospedado pelo projeto DORI DORI e será aberto em uma nova aba. O acesso à seção Jogos do portal continua restrito a membros aprovados.</p>
      </article>
    </section>
  );
}
