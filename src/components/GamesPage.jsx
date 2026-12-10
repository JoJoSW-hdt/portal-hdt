import React from "react";
import { Gamepad2, ExternalLink, Maximize2 } from "lucide-react";

const openLf2Url = "https://openlf2.github.io/OpenLF2/";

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

      <article className="panel" style={{maxWidth: 1180, margin: "0 auto 24px", padding: 18}}>
        <div style={{display:"flex", alignItems:"center", gap:14, flexWrap:"wrap", marginBottom:16}}>
          <div style={{width:58,height:58,borderRadius:14,display:"grid",placeItems:"center",background:"var(--surface-soft, rgba(128,128,128,.12))"}}>
            <Gamepad2 size={32}/>
          </div>
          <div style={{flex:1,minWidth:180}}>
            <span className="eyebrow">JOGO EM DESTAQUE</span>
            <h3 style={{margin:"5px 0"}}>Little Fighter 2 · OpenLF2</h3>
            <p style={{margin:0}}>Jogue a reimplementação de LF2 diretamente nesta página, sem sair do Heróis do Tempo.</p>
          </div>
          <a href={openLf2Url} target="_blank" rel="noopener noreferrer" className="primary-btn" style={{display:"inline-flex",alignItems:"center",gap:8,textDecoration:"none"}}>
            Abrir em outra aba <ExternalLink size={15}/>
          </a>
        </div>

        <div style={{position:"relative",width:"100%",height:"min(78vh, 860px)",minHeight:620,overflow:"hidden",borderRadius:12,background:"#111",border:"1px solid rgba(128,128,128,.25)"}}>
          <iframe
            title="Little Fighter 2 - OpenLF2"
            src={openLf2Url}
            loading="eager"
            allow="autoplay; fullscreen; gamepad"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            style={{display:"block",width:"100%",height:"100%",border:0,background:"#111"}}
          />
        </div>

        <div style={{display:"flex",alignItems:"flex-start",gap:8,marginTop:13,fontSize:12,opacity:.78}}>
          <Maximize2 size={15} style={{flexShrink:0,marginTop:1}}/>
          <p style={{margin:0}}>Use a opção de tela cheia do próprio jogo para jogar com mais espaço. Na primeira execução, o OpenLF2 solicita os dados originais do Little Fighter 2 v2.0a (aprox. 30 MB); esses dados são carregados no navegador e não são enviados ao portal. Se a incorporação não funcionar no seu navegador, use “Abrir em outra aba”.</p>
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
