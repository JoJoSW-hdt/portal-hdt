import React, { useState } from "react";
import { ArrowLeft, Axe, Heart, Shield, Sparkles, RotateCcw, Flame, Swords, FlaskConical } from "lucide-react";
import "./raidBattleDemo.css";

function RathalosArt({ hit, enraged }) {
  return <svg className={`raid-rathalos-art ${hit ? "is-hit" : ""} ${enraged ? "is-enraged" : ""}`} viewBox="0 0 560 360" role="img" aria-label="Rathalos, o rei dos céus">
    <defs>
      <linearGradient id="rathalosBody" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#f5a04b"/><stop offset=".48" stopColor="#b83c2e"/><stop offset="1" stopColor="#54252b"/></linearGradient>
      <linearGradient id="rathalosWing" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#f2c36c"/><stop offset="1" stopColor="#8f2928"/></linearGradient>
    </defs>
    <ellipse cx="290" cy="320" rx="210" ry="17" fill="#0a1716" opacity=".55"/>
    <path d="M270 171C190 91 117 52 34 64c47 25 69 55 77 92-38-21-70-20-99-8 71 22 104 66 142 115 40-24 78-45 116-48z" fill="url(#rathalosWing)" stroke="#4b2226" strokeWidth="9" strokeLinejoin="round"/>
    <path d="M278 174C347 77 425 35 526 50c-49 29-69 62-74 103 36-24 71-27 105-16-68 28-98 76-132 128-49-16-95-42-147-48z" fill="url(#rathalosWing)" stroke="#4b2226" strokeWidth="9" strokeLinejoin="round"/>
    <path d="M260 173c-40-27-71-50-108-75 30 48 40 88 30 130 32-8 62-15 91-15zM308 168c35-38 68-66 111-90-27 49-34 93-19 133-33-11-63-18-94-20z" fill="#f8d18a" opacity=".72"/>
    <path d="M187 188c-4-38 20-75 64-91 39-15 93-10 124 16 22 18 34 49 26 81-8 34-38 63-78 76-48 16-102 3-124-27-9-12-13-34-12-55z" fill="url(#rathalosBody)" stroke="#4b2226" strokeWidth="9"/>
    <path d="M337 119c44-31 91-26 117 4 15 17 17 40 2 58-19 24-55 29-93 15l-43-19z" fill="#b83c2e" stroke="#4b2226" strokeWidth="8"/>
    <path d="M418 141c31-20 64-17 92-4l-29 23 39 12c-38 21-75 19-106-1z" fill="#e5a34f" stroke="#4b2226" strokeWidth="7" strokeLinejoin="round"/>
    <path d="M391 119l22-47 11 41 29-36-1 54" fill="#e8c47b" stroke="#4b2226" strokeWidth="7" strokeLinejoin="round"/>
    <path d="M191 218c-38 26-65 58-76 91 44-5 83-24 111-55M322 244c21 32 53 51 92 54-12-35-31-60-61-79" fill="#8c302b" stroke="#4b2226" strokeWidth="8" strokeLinejoin="round"/>
    <path d="M222 253l-14 49 30-19 15 30 14-50M342 254l26 46 14-27 29 14-24-52" fill="#e8c47b" stroke="#4b2226" strokeWidth="7" strokeLinejoin="round"/>
    <path d="M198 181c-38 13-69 42-92 84 45-18 78-18 112-3" fill="none" stroke="#e8c47b" strokeWidth="10" strokeLinecap="round"/>
    <path d="M462 149l17 5" stroke="#fff2b5" strokeWidth="8" strokeLinecap="round"/><circle cx="461" cy="144" r="7" fill="#ffe78a"/>
    <path d="M112 285l-24 45M393 290l25 40" stroke="#4b2226" strokeWidth="11" strokeLinecap="round"/>
    <path d="M90 330l-22 8 8-21M419 330l23 8-9-21" fill="none" stroke="#e8c47b" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>;
}

export default function RaidBattleDemo({ onBack }) {
  const [heroHp, setHeroHp] = useState(100);
  const [bossHp, setBossHp] = useState(420);
  const [potions, setPotions] = useState(3);
  const [turn, setTurn] = useState(1);
  const [guarding, setGuarding] = useState(false);
  const [log, setLog] = useState(["Rathalos desce dos céus! A batalha começou."]);
  const [lastHit, setLastHit] = useState(false);
  const [busy, setBusy] = useState(false);
  const result = heroHp <= 0 ? "defeat" : bossHp <= 0 ? "victory" : null;

  const act = (type) => {
    if (result || busy) return;
    setBusy(true);
    let nextBoss = bossHp;
    let nextHero = heroHp;
    let nextPotions = potions;
    let message = "";
    let nextGuarding = false;
    setLastHit(false);

    if (type === "attack") {
      const damage = 42 + Math.floor(Math.random() * 19);
      nextBoss = Math.max(0, bossHp - damage);
      message = `Você golpeou com a espada e causou ${damage} de dano!`;
    } else if (type === "skill") {
      const damage = 74 + Math.floor(Math.random() * 23);
      nextBoss = Math.max(0, bossHp - damage);
      message = `CORTE DO HERÓI! Um golpe poderoso causou ${damage} de dano!`;
    } else if (type === "guard") {
      nextGuarding = true;
      message = "Você ergueu o escudo e se preparou para o impacto.";
    } else if (type === "potion" && potions > 0) {
      const heal = Math.min(38, 100 - heroHp);
      nextHero = Math.min(100, heroHp + 38);
      nextPotions -= 1;
      message = `Poção utilizada: +${heal} de vida.`;
    }

    if (nextBoss > 0) {
      const attack = 17 + Math.floor(Math.random() * 17);
      const damageTaken = nextGuarding ? Math.max(5, Math.floor(attack * .25)) : attack;
      nextHero = Math.max(0, nextHero - damageTaken);
      message += nextGuarding ? ` Rathalos atacou, mas seu escudo reduziu o dano para ${damageTaken}.` : ` Rathalos contra-atacou e causou ${damageTaken} de dano!`;
      setLastHit(true);
    } else {
      message += " Rathalos foi derrotado! A primeira vitória é sua!";
    }

    setBossHp(nextBoss);
    setHeroHp(nextHero);
    setPotions(nextPotions);
    setGuarding(false);
    setTurn((value) => value + 1);
    setLog((items) => [message, ...items].slice(0, 5));
    setTimeout(() => setBusy(false), 260);
  };

  const reset = () => {
    setHeroHp(100); setBossHp(420); setPotions(3); setTurn(1); setGuarding(false);
    setLog(["Rathalos desce dos céus! A batalha começou."]); setLastHit(false); setBusy(false);
  };

  return <main className="raid-battle-demo">
    <header className="raid-demo-top"><button onClick={onBack} className="raid-demo-back"><ArrowLeft size={16}/> VOLTAR AO RECRUTAMENTO</button><span><Sparkles size={14}/> MODO DE DEMONSTRAÇÃO</span></header>
    <div className="raid-demo-title"><small>EVENTO ESPECIAL · NATAL 2026</small><h1>O Guardião dos Céus</h1><p>Uma simulação de combate. Nenhum progresso oficial será salvo.</p></div>
    <section className="raid-arena">
      <div className="raid-arena-sky"><div className="raid-arena-moon"/><div className="raid-arena-stars">✦　·　✧　　　✦　　·　✧</div>
        <div className="raid-boss-name"><span>CHEFE 01 / 04</span><strong>RATHALOS</strong><small>REI DOS CÉUS</small></div>
        <RathalosArt hit={lastHit} enraged={bossHp <= 180}/>
        <div className="raid-boss-hp"><div><strong>RATHALOS</strong><b>{bossHp} / 420 HP</b></div><span><i style={{width:`${bossHp/420*100}%`}}/></span></div>
        {result && <div className={`raid-battle-result ${result}`}><strong>{result === "victory" ? "VITÓRIA!" : "DERROTA"}</strong><span>{result === "victory" ? "O primeiro guardião caiu!" : "O herói foi derrotado."}</span></div>}
      </div>
      <div className="raid-arena-ground"><div className="raid-hero-avatar"><span>⚔</span></div><div className="raid-hero-info"><strong>HERÓI DO TEMPO</strong><small>CLASSE · CAVALEIRO</small><div className="raid-hero-hp"><Heart size={13}/><span><i style={{width:`${heroHp}%`}}/></span><b>{heroHp}/100</b></div></div><div className="raid-turn">TURNO <b>{turn}</b></div></div>
    </section>
    <section className="raid-battle-controls"><div className="raid-battle-controls-head"><div><small>SUA VEZ</small><h2>Escolha sua ação</h2></div><span>SIMULAÇÃO · SEM LIMITE DE TENTATIVAS</span></div>
      <div className="raid-action-grid">
        <button onClick={()=>act("attack")} disabled={!!result||busy}><Swords/><strong>Ataque</strong><small>Dano consistente</small></button>
        <button onClick={()=>act("skill")} disabled={!!result||busy}><Flame/><strong>Golpe heroico</strong><small>Dano elevado</small></button>
        <button onClick={()=>act("guard")} disabled={!!result||busy}><Shield/><strong>Defender</strong><small>Reduz o próximo dano</small></button>
        <button onClick={()=>act("potion")} disabled={!!result||busy||potions===0}><FlaskConical/><strong>Poção ({potions})</strong><small>Recupera 38 HP</small></button>
      </div>
      <div className="raid-combat-log"><strong>REGISTRO DE COMBATE</strong>{log.map((line,index)=><p key={index}>{line}</p>)}</div>
      {result && <button className="raid-demo-retry" onClick={reset}><RotateCcw size={16}/> JOGAR NOVAMENTE</button>}
    </section>
    <footer className="raid-demo-foot">MODO DE TESTE · AS AÇÕES AQUI NÃO AFETAM A RAID OFICIAL</footer>
  </main>;
}
