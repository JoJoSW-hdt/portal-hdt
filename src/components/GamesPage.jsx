import React from "react";
import { Gamepad2, ExternalLink } from "lucide-react";

const openLf2Url = "/openlf2/index.html";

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

      <article className="panel" style={{maxWidth:1180,margin:"0 auto 24px",padding:20}}>
        <div style={{display:"flex",alignItems:"center",gap:14,flexWrap:"wrap"}}>
          <div style={{width:58,height:58,borderRadius:14,display:"grid",placeItems:"center",background:"var(--surface-soft, rgba(128,128,128,.12))"}}>
            <Gamepad2 size={32}/>
          </div>
          <div style={{flex:1,minWidth:180}}>
            <span className="eyebrow">JOGO</span>
            <h3 style={{margin:"5px 0"}}>Little Fighter 2 · OpenLF2</h3>
            <p style={{margin:0}}>Abra o jogo em uma tela própria para aproveitar melhor os controles e a área de jogo.</p>
          </div>
          <a href={openLf2Url} target="_blank" rel="noopener noreferrer" className="primary-btn" style={{display:"inline-flex",alignItems:"center",gap:8,textDecoration:"none"}}>
            Abrir Little Fighter 2 <ExternalLink size={15}/>
          </a>
        </div>
      </article>

      <article className="panel" style={{maxWidth:1180,margin:"0 auto",padding:20}}>
        <div style={{display:"flex",alignItems:"center",gap:14,flexWrap:"wrap"}}>
          <div style={{width:52,height:52,borderRadius:12,display:"grid",placeItems:"center",background:"var(--surface-soft, rgba(128,128,128,.12))"}}>
            <Gamepad2 size={28}/>
          </div>
          <div style={{flex:1,minWidth:180}}>
            <span className="eyebrow">OUTRO JOGO</span>
            <h3 style={{margin:"5px 0"}}>Ragnarok Battle Offline (RBO)</h3>
            <p style={{margin:0}}>Acesse a versão de navegador disponibilizada pelo projeto DORI DORI.</p>
          </div>
          <a className="primary-btn" href="https://play.kembara.io/" target="_blank" rel="noopener noreferrer" style={{display:"inline-flex",alignItems:"center",gap:8,textDecoration:"none"}}>
            Jogar RBO <ExternalLink size={15}/>
          </a>
        </div>
      </article>
    </section>
  );
}
