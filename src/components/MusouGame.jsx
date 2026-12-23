import React, { useEffect, useRef, useState } from "react";
import "./musou.css";
import worldLayout from "../../wotmusou/maps/world.json";

const WORLD = { w:worldLayout.world.width, h:worldLayout.world.height };
const SAFE = { x:worldLayout.safeZone.bounds.x, y:worldLayout.safeZone.bounds.y, w:worldLayout.safeZone.bounds.width, h:worldLayout.safeZone.bounds.height, cx:worldLayout.safeZone.spawn.x, cy:worldLayout.safeZone.spawn.y };
const regionStyle = {
  eldergreen:{id:"forest",ground:"#547b45",dark:"#365b35",accent:"#a4c66d"},
  frostmarch:{id:"ice",ground:"#86b5c3",dark:"#477d91",accent:"#d7f2f3"},
  cinderfall:{id:"lava",ground:"#9b5540",dark:"#542e32",accent:"#f4a34c"}
};
const zones = worldLayout.regions.map(region => ({...regionStyle[region.id],name:region.name,x:region.bounds.x,y:region.bounds.y,w:region.bounds.width,h:region.bounds.height}));
const basePoints = worldLayout.regions.flatMap(region => region.bases.map(base => ({...base,region:region.id})));
import eldergreenMap from "../../wotmusou/maps/eldergreen.json";
const dungeonPoints = worldLayout.regions.flatMap(region => region.dungeons.map(dungeon => ({...dungeon,zone:region.id})));
const insideSafe=(x,y)=>x>=SAFE.x&&x<=SAFE.x+SAFE.w&&y>=SAFE.y&&y<=SAFE.y+SAFE.h;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const regionAt=(x,y)=>worldLayout.regions.findIndex(r=>x>=r.bounds.x&&x<r.bounds.x+r.bounds.width&&y>=r.bounds.y&&y<r.bounds.y+r.bounds.height);


const seeded=(n)=>{let x=(n|0)+0x6D2B79F5;return()=>{x=Math.imul(x^(x>>>15),x|1);x^=x+Math.imul(x^(x>>>7),x|61);return((x^(x>>>14))>>>0)/4294967296;};};
function drawTree(ctx,x,y,variant=0,scale=1){
  ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(scale,scale);
  ctx.fillStyle="#263b2b";ctx.fillRect(-5,5,11,16);ctx.fillStyle="#735238";ctx.fillRect(-3,1,7,17);ctx.fillStyle="#24452e";ctx.fillRect(-15,-8,30,18);ctx.fillRect(-10,-18,21,17);ctx.fillRect(-5,-25,12,10);
  const greens=variant%3===0?["#315d3b","#477a43","#6d9650"]:variant%3===1?["#28523a","#3b7049","#65965b"]:["#3b6240","#557e49","#82a45b"];
  ctx.fillStyle=greens[0];ctx.fillRect(-19,-10,12,12);ctx.fillRect(7,-13,13,13);ctx.fillRect(-12,-22,20,10);ctx.fillStyle=greens[1];ctx.fillRect(-12,-14,22,13);ctx.fillRect(-7,-25,14,12);ctx.fillRect(8,-7,8,9);ctx.fillStyle=greens[2];ctx.fillRect(-7,-22,8,6);ctx.fillRect(1,-15,7,6);
  ctx.restore();
}
function drawRock(ctx,x,y,variant=0){
  ctx.fillStyle="#3e5144";ctx.fillRect(x-8,y-3,17,9);ctx.fillStyle=variant%2?"#8a9780":"#9aa48a";ctx.fillRect(x-6,y-7,11,8);ctx.fillStyle="#c0c5a3";ctx.fillRect(x-4,y-7,5,3);ctx.fillStyle="#526653";ctx.fillRect(x+4,y+2,4,3);
}
function drawHero(ctx,x,y,facing=1,frame=0){
  const bob=Math.floor(Math.sin(frame/8)*1.5),py=Math.round(y+bob);
  ctx.fillStyle="#24392d";ctx.fillRect(x-10,py+11,21,5);ctx.fillStyle="#4d372b";ctx.fillRect(x-8,py+6,6,9);ctx.fillRect(x+2,py+6,6,9);
  ctx.fillStyle="#315d3b";ctx.fillRect(x-10,py-7,20,16);ctx.fillStyle="#477d49";ctx.fillRect(x-8,py-9,16,12);ctx.fillStyle="#8b5b3b";ctx.fillRect(x-12,py-5,5,12);ctx.fillRect(x+7,py-5,5,12);
  ctx.fillStyle="#e7bd91";ctx.fillRect(x-7,py-20,14,13);ctx.fillStyle="#382b27";ctx.fillRect(x-8,py-22,16,6);ctx.fillRect(x-8,py-17,3,4);ctx.fillStyle="#f1e2bd";ctx.fillRect(x-10,py+1,20,3);
  ctx.fillStyle="#d7dce0";ctx.fillRect(x+facing*10,py-5,3,13);ctx.fillStyle="#7e5738";ctx.fillRect(x+facing*8,py-7,4,8);
}
function drawMob(ctx,x,y,tier,flash,now,phase=0){
  const palette=[["#315d3b","#91b86a","#d7e5a7"],["#477d91","#a5d9dc","#effcff"],["#873e32","#e17a45","#ffd18a"]][Math.min(2,tier)];
  const bob=Math.floor(Math.sin(now/180+phase)*2),py=Math.round(y+bob);
  ctx.fillStyle="#26362b";ctx.fillRect(x-13,py+12,26,5);ctx.fillStyle=now<flash?"#fff":palette[0];ctx.fillRect(x-12,py-9,24,21);ctx.fillRect(x-9,py-15,18,9);
  ctx.fillStyle=palette[1];ctx.fillRect(x-10,py-17,20,6);ctx.fillRect(x-15,py-6,5,13);ctx.fillRect(x+10,py-6,5,13);
  ctx.fillStyle=palette[2];ctx.fillRect(x-6,py-8,3,3);ctx.fillRect(x+4,py-8,3,3);
}
\nexport default function MusouGame({onExit,profile}) {
  const canvasRef=useRef(null), stateRef=useRef(null);
  const [stats,setStats]=useState({level:1,xp:0,gold:0,kills:0,bases:0,hp:100,maxHp:100});
  const [notice,setNotice]=useState("Você está na Safe Zone. Prepare-se antes de sair para o campo de batalha.");
  const [showControls,setShowControls]=useState(false);
  const [combat,setCombat]=useState({safe:true,combo:0,specialReady:true});

  useEffect(()=>{
    const canvas=canvasRef.current,ctx=canvas?.getContext("2d");
    if(!ctx)return undefined;
    const s={x:SAFE.cx,y:SAFE.cy,hp:100,maxHp:100,xp:0,gold:0,level:1,kills:0,bases:0,keys:{},enemies:[],baseState:basePoints.map(()=>0),dungeonUsed:new Set(),dungeons:[],lastSpawn:0,lastHud:0,lastBase:0,lastAttack:0,lastSpecial:0,attackUntil:0,specialUntil:0,attackHits:new Set(),invulnerableUntil:0,respawnUntil:0,facing:1,combo:0,comboUntil:0,wasSafe:true,defeated:false};
    s.dungeons=dungeonPoints.map(d=>({...d}));
    const spawnEnemy=(x,y)=>{const region=Math.max(0,regionAt(x,y));const tier=region;const hp=3+tier*2;s.enemies.push({x,y,tier,hp,maxHp:hp,speed:54+tier*9,xpReward:18+tier*14,goldReward:4+tier*3,attackAt:0,hitUntil:0,flashUntil:0,dead:false});};
    for(let i=0;i<18;i++){let x=1250+Math.random()*500,y=300+Math.random()*2400;if(insideSafe(x,y)){x=1200+Math.random()*500;}spawnEnemy(x,y);}
    stateRef.current=s;
    const attack=()=>{const now=performance.now();if(insideSafe(s.x,s.y)||now-s.lastAttack<360||now<s.respawnUntil)return;s.lastAttack=now;s.attackUntil=now+190;s.attackHits.clear();s.combo=now<s.comboUntil?s.combo%3+1:1;s.comboUntil=now+850;};
    const special=()=>{const now=performance.now();if(insideSafe(s.x,s.y)||now-s.lastSpecial<5200||now<s.respawnUntil)return;s.lastSpecial=now;s.specialUntil=now+380;s.enemies.forEach((e,i)=>{if(!e.dead&&Math.hypot(e.x-s.x,e.y-s.y)<205){e.hp-=4;e.flashUntil=now+220;if(e.hp<=0){e.dead=true;s.kills++;s.xp+=e.xpReward;s.gold+=e.goldReward;}}});};
    const keydown=e=>{const k=e.key.toLowerCase();if([" ","arrowup","arrowdown","arrowleft","arrowright"].includes(k))e.preventDefault();if(!s.keys[k]){if(k===" "||k==="j")attack();if(k==="k")special();}s.keys[k]=true;};
    const keyup=e=>{s.keys[e.key.toLowerCase()]=false;};
    const click=()=>attack();
    window.addEventListener("keydown",keydown);window.addEventListener("keyup",keyup);canvas.addEventListener("pointerdown",click);
    let raf=0,last=0,frame=0;
    const draw=now=>{
      const dt=Math.min((now-last)/1000||0,.04);last=now;frame++;
      const safe=insideSafe(s.x,s.y);
      if(s.defeated&&now>=s.respawnUntil){s.defeated=false;setNotice("Você se recuperou no refúgio. A próxima batalha está por sua conta!");}
      if(safe!==s.wasSafe){s.wasSafe=safe;setCombat(v=>({...v,safe}));setNotice(safe?"Você entrou na Safe Zone. Inimigos não entram aqui e seu personagem está protegido.":"Você saiu da Safe Zone. Cuidado: o combate está liberado!");}
      const dx=(s.keys.d||s.keys.arrowright?1:0)-(s.keys.a||s.keys.arrowleft?1:0),dy=(s.keys.s||s.keys.arrowdown?1:0)-(s.keys.w||s.keys.arrowup?1:0),len=Math.hypot(dx,dy)||1;
      const speed=(s.keys.shift?330:205)*dt;
      if(dx)s.facing=dx>0?1:-1;
      s.x=clamp(s.x+dx/len*speed,16,WORLD.w-16);s.y=clamp(s.y+dy/len*speed,16,WORLD.h-16);
      const zone=zones.find(z=>s.x>=z.x&&s.x<z.x+z.w)||zones[0];
      if(!safe&&!s.defeated&&now-s.lastSpawn>2600&&s.enemies.filter(e=>!e.dead).length<52){s.lastSpawn=now;const a=Math.random()*Math.PI*2,r=420+Math.random()*380;let ex=clamp(s.x+Math.cos(a)*r,24,WORLD.w-24),ey=clamp(s.y+Math.sin(a)*r,24,WORLD.h-24);if(!insideSafe(ex,ey))spawnEnemy(ex,ey);}
      if(now<s.attackUntil&&!safe){s.enemies.forEach((e,i)=>{if(e.dead||s.attackHits.has(i))return;const vx=e.x-s.x,vy=e.y-s.y,dist=Math.hypot(vx,vy);if(dist<112&&vx*s.facing>-30&&Math.abs(vy)<75){s.attackHits.add(i);e.hp-=s.combo===3?2:1;e.flashUntil=now+140;if(e.hp<=0){e.dead=true;s.kills++;s.xp+=e.xpReward;s.gold+=e.goldReward;}}});}
      s.enemies.forEach(e=>{if(e.dead)return;const d=Math.hypot(s.x-e.x,s.y-e.y);if(safe){if(d<250){e.x+=(e.x-s.x)/(d||1)*e.speed*dt;e.y+=(e.y-s.y)/(d||1)*e.speed*dt;}return;}if(d>34){e.x+=(s.x-e.x)/d*e.speed*dt;e.y+=(s.y-e.y)/d*e.speed*dt;}else if(now>e.attackAt&&now>s.invulnerableUntil){e.attackAt=now+1250;if(!safe){s.hp=Math.max(0,s.hp-8);s.invulnerableUntil=now+520;}}});
      while(s.xp>=s.level*120){s.xp-=s.level*120;s.level++;s.maxHp+=12;s.hp=Math.min(s.maxHp,s.hp+30);setNotice("Nível "+s.level+" alcançado! Seu vigor máximo aumentou.");}
      if(!safe&&now-s.lastBase>850){s.lastBase=now;basePoints.forEach((b,i)=>{if(!s.baseState[i]&&Math.hypot(s.x-b.x,s.y-b.y)<100){s.baseState[i]=1;s.bases++;s.xp+=55;s.gold+=30;setNotice("Base conquistada! A posição agora pertence à sua facção.");}});}
      if(s.hp<=0&&!s.defeated){s.defeated=true;s.x=SAFE.cx;s.y=SAFE.cy;s.hp=s.maxHp;s.respawnUntil=now+1400;setNotice("Você foi derrotado e retornou à Safe Zone. Aguarde um instante para se recuperar.");setCombat(v=>({...v,safe:true}));s.wasSafe=true;}
      const camX=clamp(s.x-canvas.width/2,0,WORLD.w-canvas.width),camY=clamp(s.y-canvas.height/2,0,WORLD.h-canvas.height);
      ctx.clearRect(0,0,canvas.width,canvas.height);
      zones.forEach(z=>{ctx.fillStyle=z.ground;ctx.fillRect(z.x-camX,z.y-camY,z.w,z.h);});
      // Hand-authored Eldergreen terrain: meadows, winding roads, creek and clearings.
      if(zone.id==="forest"){
        const p=eldergreenMap.palette;ctx.fillStyle=p.meadow;ctx.fillRect(-camX,-camY,1600,3000);
        eldergreenMap.clearings.forEach(c=>{ctx.fillStyle=p.clearing;ctx.beginPath();ctx.ellipse(c.x-camX,c.y-camY,c.rx,c.ry,0,0,Math.PI*2);ctx.fill();});
        const strokePath=(points,width,color)=>{ctx.beginPath();points.forEach((pt,i)=>{const x=pt[0]-camX,y=pt[1]-camY;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});ctx.lineCap="round";ctx.lineJoin="round";ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();};
        eldergreenMap.water.forEach(w=>{if(w.points)strokePath(w.points,w.width+12,p.waterLight);else{ctx.fillStyle=p.waterLight;ctx.beginPath();ctx.ellipse(w.x-camX,w.y-camY,w.rx+7,w.ry+7,0,0,Math.PI*2);ctx.fill();}});
        eldergreenMap.water.forEach(w=>{if(w.points)strokePath(w.points,w.width,p.water);else{ctx.fillStyle=p.water;ctx.beginPath();ctx.ellipse(w.x-camX,w.y-camY,w.rx,w.ry,0,0,Math.PI*2);ctx.fill();}});
        eldergreenMap.paths.forEach(path=>{strokePath(path.points,path.width+18,p.roadEdge);strokePath(path.points,path.width,p.road);});
        let seed=eldergreenMap.props.treeSeed;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
        for(let i=0;i<eldergreenMap.props.treeCount;i++){const x=35+rand()*1530,y=35+rand()*2930;const forest=eldergreenMap.forests.find(f=>x>=f.x&&x<=f.x+f.w&&y>=f.y&&y<=f.y+f.h);if(!forest||rand()>forest.density||insideSafe(x,y)||eldergreenMap.clearings.some(c=>Math.hypot((x-c.x)/c.rx,(y-c.y)/c.ry)<1.12)||eldergreenMap.paths.some(p=>{for(let j=1;j<p.points.length;j++){const a=p.points[j-1],b=p.points[j],dx=b[0]-a[0],dy=b[1]-a[1],t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy),0,1);if(Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)<p.width*.72)return true;}return false;}))continue;const sx=x-camX,sy=y-camY;if(sx<-45||sy<-55||sx>canvas.width+45||sy>canvas.height+55)continue;drawTree(ctx,sx,sy,Math.floor(rand()*6),.9+rand()*.35);}
        for(let i=0;i<eldergreenMap.props.rockCount;i++){const x=(i*173+91)%1560,y=(i*239+47)%2960,sx=x-camX,sy=y-camY;if(sx<0||sy<0||sx>canvas.width||sy>canvas.height||insideSafe(x,y))continue;drawRock(ctx,sx,sy,i);}
        for(let i=0;i<eldergreenMap.props.flowerCount;i++){const clearing=eldergreenMap.clearings[i%eldergreenMap.clearings.length];const angle=i*2.399963;const spread=.25+((i*37)%71)/100;const x=clearing.x+Math.cos(angle)*clearing.rx*spread,y=clearing.y+Math.sin(angle)*clearing.ry*spread;if(insideSafe(x,y))continue;const sx=x-camX,sy=y-camY;if(sx<-8||sy<-8||sx>canvas.width+8||sy>canvas.height+8)continue;ctx.fillStyle=i%3===0?"#f2d77d":i%3===1?"#e7a7a2":"#d7d9a0";for(let petal=0;petal<4;petal++){const px=sx+Math.cos(petal*Math.PI/2)*2,py=sy+Math.sin(petal*Math.PI/2)*2;ctx.fillRect(px-1,py-1,3,3);}ctx.fillStyle="#6a633d";ctx.fillRect(sx,sy,2,2);}
        eldergreenMap.landmarks.forEach(mark=>{const x=mark.x-camX,y=mark.y-camY;if(x<-100||y<-100||x>canvas.width+100||y>canvas.height+100)return;ctx.save();ctx.textAlign="center";ctx.font="bold 10px monospace";ctx.fillStyle="#203328";if(mark.type==="mill"){ctx.fillRect(x-25,y-19,50,38);ctx.fillStyle="#bca77a";ctx.fillRect(x-20,y-15,40,29);ctx.strokeStyle="#5a4b37";ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x-23,y-20);ctx.lineTo(x,y-38);ctx.lineTo(x+23,y-20);ctx.stroke();}else if(mark.type==="ruin"){ctx.fillRect(x-30,y-18,13,36);ctx.fillRect(x+17,y-28,13,46);ctx.fillRect(x-17,y-24,34,8);}else if(mark.type==="camp"){ctx.fillStyle="#6c4a32";ctx.beginPath();ctx.moveTo(x,y-23);ctx.lineTo(x-25,y+15);ctx.lineTo(x+25,y+15);ctx.fill();ctx.fillStyle="#d0aa69";ctx.fillRect(x-3,y-2,6,17);}else{ctx.fillStyle="#315d3b";for(let j=0;j<5;j++){ctx.beginPath();ctx.arc(x+Math.cos(j*1.256)*23,y+Math.sin(j*1.256)*18,16,0,Math.PI*2);ctx.fill();}}ctx.fillStyle="#fff4d2";ctx.strokeStyle="#253b2c";ctx.lineWidth=3;ctx.strokeText(mark.name,x,y+47);ctx.fillText(mark.name,x,y+47);ctx.restore();});
      }else{\n        const rng=seeded(zone.id==="ice"?702:1902);ctx.save();ctx.globalAlpha=.23;for(let i=0;i<260;i++){const wx=zone.x+rng()*zone.w,wy=rng()*WORLD.h,sx=wx-camX,sy=wy-camY;if(sx<0||sy<0||sx>canvas.width||sy>canvas.height)continue;ctx.fillStyle=zone.id==="ice"?(i%3?"#e8f7f5":"#4c8290"):(i%3?"#382f32":"#e18a55");ctx.fillRect(Math.round(sx),Math.round(sy),i%4+2,i%4+2);}ctx.globalAlpha=.16;ctx.strokeStyle=zone.dark;ctx.lineWidth=2;for(let x=zone.x;x<zone.x+zone.w;x+=96){ctx.beginPath();ctx.moveTo(x-camX,0);ctx.lineTo(x-camX,canvas.height);ctx.stroke();}for(let y=0;y<WORLD.h;y+=96){ctx.beginPath();ctx.moveTo(0,y-camY);ctx.lineTo(canvas.width,y-camY);ctx.stroke();}ctx.restore();}
      // Safe Zone settlement: walls, gate, buildings and a clearly marked sanctuary.
      const sx=SAFE.x-camX,sy=SAFE.y-camY;ctx.fillStyle="#263d2c";ctx.fillRect(sx,sy,SAFE.w,SAFE.h);ctx.fillStyle="#78945d";ctx.fillRect(sx+12,sy+12,SAFE.w-24,SAFE.h-24);ctx.strokeStyle="#e6d6a1";ctx.lineWidth=8;ctx.strokeRect(sx+8,sy+8,SAFE.w-16,SAFE.h-16);ctx.fillStyle="#d9c38a";ctx.fillRect(sx+SAFE.w/2-65,sy+SAFE.h-20,130,30);
      [[sx+110,sy+100],[sx+520,sy+110],[sx+115,sy+470],[sx+520,sy+470]].forEach(([x,y])=>{ctx.fillStyle="#614b37";ctx.fillRect(x,y,170,120);ctx.fillStyle="#9d7952";ctx.fillRect(x+12,y+12,146,96);ctx.fillStyle="#49372c";ctx.fillRect(x+68,y+60,34,60);});
      ctx.fillStyle="#fff4c8";ctx.textAlign="center";ctx.font="bold 18px monospace";ctx.fillText("SAFE ZONE · REFÚGIO",sx+SAFE.w/2,sy+SAFE.h/2-12);ctx.font="12px monospace";ctx.fillText("ÁREA DE PREPARAÇÃO",sx+SAFE.w/2,sy+SAFE.h/2+14);
      basePoints.forEach((b,i)=>{const x=b.x-camX,y=b.y-camY;ctx.fillStyle=s.baseState[i]?"#e4c76c":"#4a3430";ctx.fillRect(x-34,y-26,68,52);ctx.fillStyle=s.baseState[i]?"#f9e8a1":"#c26b50";ctx.fillRect(x-25,y-18,50,36);ctx.fillStyle="#fff";ctx.font="bold 12px monospace";ctx.textAlign="center";ctx.fillText(s.baseState[i]?"ALIADA":"BASE INIMIGA",x,y+45);});
      s.dungeons.forEach((d,i)=>{if(s.dungeonUsed.has(i))return;const x=d.x-camX,y=d.y-camY;ctx.fillStyle="#211c2c";ctx.fillRect(x-25,y-24,50,48);ctx.fillStyle="#d7b5ff";ctx.fillRect(x-13,y-12,26,24);ctx.fillStyle="#fff";ctx.font="10px monospace";ctx.textAlign="center";ctx.fillText(d.name.toUpperCase(),x,y+39);ctx.font="9px monospace";ctx.fillText("AMEAÇA TIER "+d.tier,x,y+52);});
      s.enemies.forEach(e=>{if(e.dead)return;const x=e.x-camX,y=e.y-camY;drawMob(ctx,x,y,e.tier,e.flashUntil,now,e.x+e.y);ctx.fillStyle="#2b1e20";ctx.fillRect(x-14,y-34,28,4);ctx.fillStyle="#d65d55";ctx.fillRect(x-14,y-34,28*(e.hp/e.maxHp),4);});
      const px=s.x-camX,py=s.y-camY;if(now<s.invulnerableUntil){ctx.globalAlpha=.55;}drawHero(ctx,px,py,s.facing,frame);ctx.globalAlpha=1;
      if(now<s.attackUntil||now<s.specialUntil){ctx.strokeStyle=now<s.specialUntil?"#a9e7ff":"#fff1a6";ctx.lineWidth=now<s.specialUntil?9:5;ctx.beginPath();ctx.arc(px+s.facing*22,py,now<s.specialUntil?180:92,s.facing>0?-.95:Math.PI-.95,s.facing>0?.95:Math.PI+.95);ctx.stroke();}
      ctx.fillStyle="#17231cdd";ctx.fillRect(12,12,300,92);ctx.strokeStyle="#c7d7a0";ctx.lineWidth=2;ctx.strokeRect(12,12,300,92);ctx.fillStyle="#fff";ctx.font="bold 14px monospace";ctx.textAlign="left";ctx.fillText("NÍVEL "+s.level+" · "+zone.name,22,34);ctx.fillText("EXP "+s.xp+" / "+(s.level*120)+" · OURO "+s.gold,22,56);ctx.fillText("BASES "+s.bases+"/6 · ABATES "+s.kills,22,78);ctx.fillStyle="#432b2b";ctx.fillRect(22,87,270,9);ctx.fillStyle="#d85f54";ctx.fillRect(22,87,270*(s.hp/s.maxHp),9);
      ctx.fillStyle="#17231cdd";ctx.fillRect(canvas.width-174,12,162,94);zones.forEach(z=>{ctx.fillStyle=z.ground;ctx.fillRect(canvas.width-166+(z.x/WORLD.w)*146,24,146/3,54);});basePoints.forEach((b,i)=>{ctx.fillStyle=s.baseState[i]?"#f3d879":"#d65d55";ctx.fillRect(canvas.width-166+(b.x/WORLD.w)*146-2,24+(b.y/WORLD.h)*54-2,4,4);});s.dungeons.forEach((d,i)=>{if(s.dungeonUsed.has(i))return;ctx.fillStyle="#cda7ff";ctx.fillRect(canvas.width-166+(d.x/WORLD.w)*146-2,24+(d.y/WORLD.h)*54-2,4,4);});ctx.fillStyle="#fff";ctx.fillRect(canvas.width-166+(s.x/WORLD.w)*146-2,24+(s.y/WORLD.h)*54-2,5,5);ctx.strokeStyle="#fff";ctx.strokeRect(canvas.width-166,24,146,54);
      if(frame%12===0)setStats({level:s.level,xp:s.xp,gold:s.gold,kills:s.kills,bases:s.bases,hp:s.hp,maxHp:s.maxHp});
      if(frame%18===0)setCombat(v=>({...v,safe,combo:s.combo,specialReady:now-s.lastSpecial>=5200}));
      raf=requestAnimationFrame(draw);
    };
    raf=requestAnimationFrame(draw);
    return()=>{cancelAnimationFrame(raf);window.removeEventListener("keydown",keydown);window.removeEventListener("keyup",keyup);canvas.removeEventListener("pointerdown",click);};
  },[]);

  const useSpecial=()=>{const s=stateRef.current;if(!s||insideSafe(s.x,s.y)||performance.now()-s.lastSpecial<5200||performance.now()<s.respawnUntil)return;s.lastSpecial=performance.now();s.specialUntil=s.lastSpecial+380;s.enemies.forEach(e=>{if(!e.dead&&Math.hypot(e.x-s.x,e.y-s.y)<205){e.hp-=4;e.flashUntil=s.lastSpecial+220;if(e.hp<=0){e.dead=true;s.kills++;s.xp+=e.xpReward;s.gold+=e.goldReward;}}});};
  const enterDungeon=()=>{const s=stateRef.current;if(!s)return;let nearest=-1,dist=Infinity;s.dungeons.forEach((d,i)=>{if(!s.dungeonUsed.has(i)){const n=Math.hypot(s.x-d.x,s.y-d.y);if(n<dist){dist=n;nearest=i;}}});if(nearest>=0&&dist<120){s.dungeonUsed.add(nearest);s.xp+=100;s.gold+=80;setNotice("Dungeon concluída! Recompensas adicionadas.");}else setNotice("Aproxime-se de uma entrada de dungeon para interagir.");};

  return <section className="musou-page">
    <header className="musou-header"><div><span className="eyebrow">WAR OF TIME / RPG DE AÇÃO</span><h1>THE GREAT FRONTIER</h1><p>Um mundo. Três biomas. Um refúgio para começar sua jornada.</p></div><button className="outline-btn" onClick={onExit}>← Seleção de jogos</button></header>
    <div className="musou-hud"><span>⚔ NÍVEL {stats.level}</span><span>♥ {stats.hp}/{stats.maxHp} HP</span><span>✦ {stats.xp} EXP</span><span>◆ {stats.gold} OURO</span><span>BASES {stats.bases}/6</span><span>ABATES {stats.kills}</span></div>
    <div className="musou-world-wrap"><canvas ref={canvasRef} width="960" height="560" aria-label="Mapa do Musou RPG com Safe Zone e três biomas"/></div>
    <div className="musou-actions"><button className="musou-idle" disabled={combat.safe} onClick={useSpecial}>✦ HABILIDADE ESPECIAL (K) · {combat.specialReady?"PRONTA":"RECARGA"}</button><button className="outline-btn" onClick={enterDungeon}>ENTRAR NA DUNGEON PRÓXIMA</button><button className="outline-btn" onClick={()=>setShowControls(v=>!v)}>COMANDOS</button></div>
    {showControls&&<div className="musou-controls"><strong>WASD / Setas</strong> mover · <strong>Espaço / J / clique</strong> ataque básico e combo · <strong>K</strong> habilidade em área · <strong>Shift</strong> correr. A Safe Zone protege você de inimigos e bloqueia ataques.</div>}
    <p className="musou-notice">{combat.safe?"🛡 SAFE ZONE ATIVA · Você está protegido.": "⚔ ZONA DE COMBATE · Inimigos podem atacar você."} {notice}</p>
    <p className="musou-footnote">{profile?.id?"Sessão conectada":"Modo visitante"} · Farm offline ficará para uma etapa futura. O combate e a progressão ainda são protótipos locais.</p>
  </section>;
}
