import React, { useEffect, useRef, useState } from "react";
import "./musou.css";

const WORLD = { w: 4800, h: 3000 };
const zones = [
  { id:"forest", name:"Florestas de Eldergreen", x:0, y:0, w:1600, h:3000, ground:"#547b45", dark:"#365b35", accent:"#a4c66d", enemy:"Batedores da Mata" },
  { id:"ice", name:"Terras Gélidas", x:1600, y:0, w:1600, h:3000, ground:"#86b5c3", dark:"#477d91", accent:"#d7f2f3", enemy:"Legião Glacial" },
  { id:"lava", name:"Ermos de Brasa", x:3200, y:0, w:1600, h:3000, ground:"#9b5540", dark:"#542e32", accent:"#f4a34c", enemy:"Guerreiros da Cinza" }
];
const basePoints = [{x:650,y:700},{x:1120,y:2200},{x:2200,y:800},{x:2800,y:2250},{x:3650,y:720},{x:4200,y:2200}];
const dungeonPoints = [{x:390,y:1450,zone:"forest"},{x:1300,y:2600,zone:"forest"},{x:1950,y:1550,zone:"ice"},{x:2850,y:500,zone:"ice"},{x:3500,y:1500,zone:"lava"},{x:4450,y:2600,zone:"lava"}];

export default function MusouGame({ onExit, profile }) {
  const canvasRef = useRef(null);
  const stateRef = useRef(null);
  const [idle, setIdle] = useState(false);
  const [stats, setStats] = useState({ level:1, xp:0, gold:0, kills:0, bases:0, dungeon:"" });
  const [notice, setNotice] = useState("Explore o mundo e aproxime-se das bases para conquistá-las.");
  const [showControls, setShowControls] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return undefined;
    const s = { x:800, y:1500, hp:100, xp:0, gold:0, level:1, kills:0, bases:0, idle:false, attackUntil:0, lastFarm:0, lastSpawn:0, keys:{}, enemies:[], particles:[], baseState:basePoints.map(()=>0), dungeonUsed:new Set(), lastBase:0 };
    for(let i=0;i<22;i++) s.enemies.push({x:520+Math.random()*850,y:350+Math.random()*2200,hp:2,kind:0});
    s.dungeons=dungeonPoints.map(d=>{const z=zones.find(q=>q.id===d.zone);return {...d,x:z.x+180+Math.random()*(z.w-360),y:180+Math.random()*(WORLD.h-360)};});
    stateRef.current=s;
    const keydown=e=>{s.keys[e.key.toLowerCase()]=true;if([" ","arrowup","arrowdown","arrowleft","arrowright"].includes(e.key.toLowerCase()))e.preventDefault();if(e.key===" ")s.attackUntil=performance.now()+260;};
    const keyup=e=>{s.keys[e.key.toLowerCase()]=false;};
    const click=()=>{s.attackUntil=performance.now()+260;};
    window.addEventListener("keydown",keydown);window.addEventListener("keyup",keyup);canvas.addEventListener("pointerdown",click);
    let raf=0,last=0,frame=0;
    const draw=(now)=>{
      const dt=Math.min((now-last)/1000||0,0.04);last=now;frame++;
      const zone=zones.find(z=>s.x>=z.x&&s.x<z.x+z.w)||zones[0];
      if(s.idle && now-s.lastFarm>1800){s.lastFarm=now;s.xp+=5;s.gold+=2;if(s.xp>=s.level*100){s.xp-=s.level*100;s.level++;}}
      if(now-s.lastSpawn>2200&&s.enemies.length<55){s.lastSpawn=now;const a=Math.random()*Math.PI*2;s.enemies.push({x:Math.max(20,Math.min(WORLD.w-20,s.x+Math.cos(a)*(500+Math.random()*500))),y:Math.max(20,Math.min(WORLD.h-20,s.y+Math.sin(a)*(400+Math.random()*450))),hp:2,kind:0});}
      const speed=(s.keys.shift?330:210)*dt;
      let dx=(s.keys.d||s.keys.arrowright?1:0)-(s.keys.a||s.keys.arrowleft?1:0),dy=(s.keys.s||s.keys.arrowdown?1:0)-(s.keys.w||s.keys.arrowup?1:0),len=Math.hypot(dx,dy)||1;
      s.x=Math.max(16,Math.min(WORLD.w-16,s.x+dx/len*speed));s.y=Math.max(16,Math.min(WORLD.h-16,s.y+dy/len*speed));
      if(now<s.attackUntil){s.enemies.forEach(e=>{if(e.hp>0&&Math.hypot(e.x-s.x,e.y-s.y)<125){e.hp=0;s.kills++;s.xp+=12;s.gold+=3;}});}
      s.enemies.forEach(e=>{if(e.hp>0){const d=Math.hypot(s.x-e.x,s.y-e.y);if(d>35){e.x+=(s.x-e.x)/d*48*dt;e.y+=(s.y-e.y)/d*48*dt;}}});
      if(now-s.lastBase>1000){s.lastBase=now;basePoints.forEach((b,i)=>{if(s.baseState[i]===0&&Math.hypot(s.x-b.x,s.y-b.y)<135){s.baseState[i]=1;s.bases++;s.xp+=60;s.gold+=35;}});}
      const camX=Math.max(0,Math.min(WORLD.w-canvas.width,s.x-canvas.width/2)),camY=Math.max(0,Math.min(WORLD.h-canvas.height,s.y-canvas.height/2));
      ctx.clearRect(0,0,canvas.width,canvas.height);
      zones.forEach(z=>{ctx.fillStyle=z.ground;ctx.fillRect(z.x-camX,z.y-camY,z.w,z.h);ctx.strokeStyle=z.dark;ctx.globalAlpha=.25;for(let x=z.x;x<z.x+z.w;x+=72){ctx.beginPath();ctx.moveTo(x-camX,0);ctx.lineTo(x-camX,canvas.height);ctx.stroke();}for(let y=z.y;y<z.y+z.h;y+=72){ctx.beginPath();ctx.moveTo(0,y-camY);ctx.lineTo(canvas.width,y-camY);ctx.stroke();}ctx.globalAlpha=1;});
      // Natural landmarks give each continuous biome its own visual language.
      for(let i=0;i<210;i++){const x=(i*197+83)%WORLD.w,y=(i*313+151)%WORLD.h,z=zones.find(q=>x>=q.x&&x<q.x+q.w);ctx.fillStyle=z.id==="forest"?"#294c2e":z.id==="ice"?"#d6eef0":"#5c302c";ctx.globalAlpha=.34;ctx.fillRect(x-camX,y-camY,18,18);ctx.globalAlpha=1;}
      basePoints.forEach((b,i)=>{const x=b.x-camX,y=b.y-camY;ctx.fillStyle=s.baseState[i]?"#e4c76c":"#4a3430";ctx.fillRect(x-34,y-26,68,52);ctx.fillStyle=s.baseState[i]?"#f9e8a1":"#c26b50";ctx.fillRect(x-25,y-18,50,36);ctx.fillStyle="#fff";ctx.font="bold 12px monospace";ctx.textAlign="center";ctx.fillText(s.baseState[i]?"ALIADA":"BASE INIMIGA",x,y+45);});
      s.dungeons.forEach((d,i)=>{if(s.dungeonUsed.has(i))return;const x=d.x-camX,y=d.y-camY;ctx.fillStyle="#211c2c";ctx.fillRect(x-25,y-24,50,48);ctx.fillStyle="#d7b5ff";ctx.fillRect(x-13,y-12,26,24);ctx.fillStyle="#fff";ctx.font="11px monospace";ctx.textAlign="center";ctx.fillText("DUNGEON",x,y+39);});
      s.enemies.forEach(e=>{if(e.hp<=0)return;const x=e.x-camX,y=e.y-camY;ctx.fillStyle="#36222a";ctx.fillRect(x-10,y-15,20,30);ctx.fillStyle=zone.accent;ctx.fillRect(x-7,y-23,14,9);});
      const px=s.x-camX,py=s.y-camY;ctx.fillStyle="#172b22";ctx.fillRect(px-12,py-18,24,35);ctx.fillStyle="#e7d7a0";ctx.fillRect(px-9,py-30,18,14);ctx.fillStyle="#f4f0dc";ctx.fillRect(px-11,py-4,22,18);
      if(now<s.attackUntil){ctx.strokeStyle="#fff1a6";ctx.lineWidth=5;ctx.beginPath();ctx.arc(px,py,95,-.9,.9);ctx.stroke();}
      ctx.fillStyle="#17231cdd";ctx.fillRect(12,12,275,78);ctx.fillStyle="#fff";ctx.font="bold 14px monospace";ctx.textAlign="left";ctx.fillText("NÍVEL "+s.level+" · "+zone.name,22,34);ctx.fillText("EXP "+s.xp+" / "+(s.level*100)+" · OURO "+s.gold,22,56);ctx.fillText("BASES "+s.bases+"/6 · ABATES "+s.kills,22,78);
      // Minimap shows all three biomes in one connected world.
      ctx.fillStyle="#17231cdd";ctx.fillRect(canvas.width-174,12,162,94);zones.forEach(z=>{ctx.fillStyle=z.ground;ctx.fillRect(canvas.width-166+(z.x/WORLD.w)*146,24,146/3,54);});ctx.fillStyle="#fff";ctx.fillRect(canvas.width-166+(s.x/WORLD.w)*146-2,49+(s.y/WORLD.h)*24-2,5,5);ctx.strokeStyle="#fff";ctx.strokeRect(canvas.width-166,24,146,54);
      if(frame%45===0)setStats({level:s.level,xp:s.xp,gold:s.gold,kills:s.kills,bases:s.bases,dungeon:""});
      raf=requestAnimationFrame(draw);
    };
    raf=requestAnimationFrame(draw);
    return()=>{cancelAnimationFrame(raf);window.removeEventListener("keydown",keydown);window.removeEventListener("keyup",keyup);canvas.removeEventListener("pointerdown",click);};
  }, []);

  const toggleIdle=()=>{const s=stateRef.current;if(!s)return;s.idle=!s.idle;setIdle(s.idle);setNotice(s.idle?"Farm idle ativado: EXP e ouro acumulados enquanto você organiza sua próxima expedição.":"Farm idle pausado.");};
  const enterDungeon=()=>{const s=stateRef.current;if(!s)return;let nearest=-1,dist=Infinity;s.dungeons.forEach((d,i)=>{if(!s.dungeonUsed.has(i)){const n=Math.hypot(s.x-d.x,s.y-d.y);if(n<dist){dist=n;nearest=i;}}});if(nearest>=0&&dist<160){s.dungeonUsed.add(nearest);s.xp+=100;s.gold+=80;setStats({level:s.level,xp:s.xp,gold:s.gold,kills:s.kills,bases:s.bases,dungeon:"Dungeon concluída!"});setNotice("Dungeon explorada! Recompensas adicionadas ao seu inventário.");}else setNotice("Aproxime-se de uma entrada de dungeon no mapa para explorá-la.");};
  const syncStats=()=>{const s=stateRef.current;if(s)setStats({level:s.level,xp:s.xp,gold:s.gold,kills:s.kills,bases:s.bases,dungeon:stats.dungeon});};

  return <section className="musou-page">
    <header className="musou-header"><div><span className="eyebrow">WAR OF TIME / RPG DE AÇÃO</span><h1>THE GREAT FRONTIER</h1><p>Um mundo. Três biomas. Infinitas batalhas.</p></div><button className="outline-btn" onClick={onExit}>← Seleção de jogos</button></header>
    <div className="musou-hud"><span>⚔ NÍVEL {stats.level}</span><span>✦ {stats.xp} EXP</span><span>◆ {stats.gold} OURO</span><span>BASES {stats.bases}/6</span><span>ABATES {stats.kills}</span></div>
    <div className="musou-world-wrap"><canvas ref={canvasRef} width="960" height="560" aria-label="Mapa contínuo de três biomas do Musou RPG"/></div>
    <div className="musou-actions"><button className={idle?"musou-idle active":"musou-idle"} onClick={toggleIdle}>{idle?"Ⅱ PAUSAR FARM IDLE":"▶ ATIVAR FARM IDLE"}</button><button className="outline-btn" onClick={enterDungeon}>ENTRAR NA DUNGEON PRÓXIMA</button><button className="outline-btn" onClick={syncStats}>ATUALIZAR STATUS</button><button className="outline-btn" onClick={()=>setShowControls(v=>!v)}>COMANDOS</button></div>
    {showControls&&<div className="musou-controls"><strong>WASD / Setas</strong> mover · <strong>Espaço ou clique</strong> atacar · <strong>Shift</strong> correr · Aproxime-se das bases para capturá-las.</div>}
    <p className="musou-notice">{notice}</p>
    <p className="musou-footnote">{profile?.id?"Sessão conectada · protótipo de mundo e combate":"Modo visitante · entre no portal para vincular seu progresso"} · Protótipo inicial: sistemas de progressão e mundo serão ampliados.</p>
  </section>;
}
