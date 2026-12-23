import React, { useEffect, useRef, useState } from "react";
import "./musou.css";
import worldLayout from "../../wotmusou/maps/world.json";

const WORLD = { w:worldLayout.world.width, h:worldLayout.world.height };
const fusionTilesetUrl = new URL("../../wotmusou/tilesets/grassland-sprites.webp", import.meta.url).href;
const hearthomeTilesetUrl = new URL("../../wotmusou/tilesets/hearthome-sprites.webp", import.meta.url).href;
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
function drawAtlasTree(ctx,atlas,x,y,variant=0,scale=1){
  const w=(variant%4===0?108:92)*scale,h=(variant%4===0?108:96)*scale;
  ctx.save();ctx.translate(Math.round(x),Math.round(y));
  ctx.fillStyle="rgba(22,43,29,.38)";ctx.beginPath();ctx.ellipse(0,5,w*.42,12*scale,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#62452f";ctx.fillRect(-6*scale,-18*scale,12*scale,42*scale);ctx.fillStyle="#9a7047";ctx.fillRect(-2*scale,-15*scale,3*scale,34*scale);
  if(variant%2) {ctx.translate(w,0);ctx.scale(-1,1);}
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(atlas,48,0,100,105,-w/2,-h+10,w,h);
  ctx.restore();
}
function drawTree(ctx,x,y,variant=0,scale=1){
  ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(scale,scale);
  ctx.fillStyle="#233b2b";ctx.beginPath();ctx.ellipse(1,15,27,10,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#62452f";ctx.fillRect(-5,-1,10,27);ctx.fillStyle="#9a7047";ctx.fillRect(-2,2,3,19);
  const palettes=[["#1c3b29","#285438","#3d7042","#60934d","#94b968"],["#234632","#326746","#4a8050","#72a35e","#a5c879"],["#294a35","#3d6b43","#557f4b","#82a55d","#b8c982"]];
  const g=palettes[variant%3];
  const blob=(bx,by,rx,ry,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(bx,by,rx,ry,0,0,Math.PI*2);ctx.fill();};
  blob(0,-7,24,20,g[0]);blob(-14,-8,13,15,g[1]);blob(13,-11,14,16,g[1]);blob(-5,-21,15,13,g[1]);blob(5,1,15,11,g[1]);
  blob(-8,-12,13,12,g[2]);blob(9,-16,12,13,g[2]);blob(0,-25,10,9,g[2]);blob(17,-4,8,10,g[2]);
  blob(-8,-21,8,7,g[3]);blob(5,-19,9,8,g[3]);blob(15,-8,7,7,g[3]);blob(-18,-5,7,8,g[3]);
  blob(-5,-24,5,4,g[4]);blob(5,-17,4,4,g[4]);blob(-15,-8,3,4,g[4]);
  if(variant%5===0){ctx.fillStyle="#d7c17b";ctx.fillRect(-16,-5,3,3);ctx.fillRect(12,-12,3,3);}
  ctx.restore();
}
function drawRock(ctx,x,y,variant=0){
  ctx.fillStyle="#314438";ctx.fillRect(x-10,y+1,21,7);ctx.fillStyle=variant%2?"#778c7b":"#8b9a83";ctx.fillRect(x-8,y-5,16,8);ctx.fillRect(x-4,y-10,9,7);ctx.fillStyle="#bdc9a7";ctx.fillRect(x-4,y-9,6,3);ctx.fillRect(x+3,y-4,4,2);ctx.fillStyle="#526653";ctx.fillRect(x-9,y+3,5,2);
}
function drawHero(ctx,x,y,facing=1,frame=0){
  const moving=Math.sin(frame/3),bob=Math.floor(Math.sin(frame/8)*1.5),py=Math.round(y+bob),step=Math.round(moving*2);
  ctx.fillStyle="#1c3026";ctx.fillRect(x-12,py+14,24,5);
  ctx.fillStyle="#493326";ctx.fillRect(x-8,py+7+step,6,10);ctx.fillRect(x+2,py+7-step,6,10);
  ctx.fillStyle="#876044";ctx.fillRect(x-9,py+13+step,8,4);ctx.fillRect(x+1,py+13-step,8,4);
  ctx.fillStyle="#315d3b";ctx.fillRect(x-11,py-8,22,18);ctx.fillStyle="#477d49";ctx.fillRect(x-8,py-10,16,13);ctx.fillStyle="#6d9853";ctx.fillRect(x-5,py-8,8,7);
  ctx.fillStyle="#8b5b3b";ctx.fillRect(x-14,py-5,5,12);ctx.fillRect(x+9,py-5,5,12);ctx.fillStyle="#e7bd91";ctx.fillRect(x-7,py-21,14,13);ctx.fillStyle="#382b27";ctx.fillRect(x-8,py-23,16,6);ctx.fillRect(x-8,py-18,3,4);
  ctx.fillStyle="#f1e2bd";ctx.fillRect(x-10,py+1,20,3);ctx.fillStyle="#d7dce0";ctx.fillRect(x+facing*11,py-8,3,17);ctx.fillStyle="#7e5738";ctx.fillRect(x+facing*9,py-9,4,8);
  ctx.fillStyle="#2b241e";ctx.fillRect(x+facing*4,py-16,2,2);
}
function drawMob(ctx,x,y,tier,flash,now,phase=0){
  const palettes=[["#274b32","#6c9650","#c7d88b"],["#426c80","#83b7c4","#e5f6f2"],["#71372f","#c45b3d","#ffbd69"]],p=palettes[Math.min(2,tier)];
  const bob=Math.floor(Math.sin(now/180+phase)*2),py=Math.round(y+bob),body=now<flash?"#fff":p[0];
  ctx.fillStyle="#1f2d28";ctx.fillRect(x-14,py+12,28,6);
  ctx.fillStyle=body;ctx.fillRect(x-12,py-9,24,21);ctx.fillRect(x-9,py-16,18,9);
  ctx.fillStyle=p[1];ctx.fillRect(x-11,py-18,22,6);ctx.fillRect(x-16,py-5,6,13);ctx.fillRect(x+10,py-5,6,13);
  ctx.fillStyle=p[2];ctx.fillRect(x-7,py-9,4,4);ctx.fillRect(x+4,py-9,4,4);
  if(tier===1){ctx.fillStyle=p[1];ctx.fillRect(x-12,py-24,5,10);ctx.fillRect(x+7,py-24,5,10);}
  if(tier===2){ctx.fillStyle="#e28a43";ctx.fillRect(x-16,py-12,6,8);ctx.fillRect(x+10,py-12,6,8);}
}

export default function MusouGame({onExit,profile}) {
  const canvasRef=useRef(null), stateRef=useRef(null);
  const [stats,setStats]=useState({level:1,xp:0,gold:0,kills:0,bases:0,hp:100,maxHp:100});
  const [notice,setNotice]=useState("Você está na Safe Zone. Prepare-se antes de sair para o campo de batalha.");
  const [showControls,setShowControls]=useState(false);
  const [combat,setCombat]=useState({safe:true,combo:0,specialReady:true});

  useEffect(()=>{
    const canvas=canvasRef.current,ctx=canvas?.getContext("2d");
    if(!ctx)return undefined;
    const atlas=new Image();let atlasReady=false;atlas.onload=()=>{atlasReady=true;};atlas.src=fusionTilesetUrl;
    const villageAtlas=new Image();let villageAtlasReady=false;villageAtlas.onload=()=>{villageAtlasReady=true;};villageAtlas.src=hearthomeTilesetUrl;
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
      zones.forEach(z=>{
        ctx.fillStyle=z.ground;ctx.fillRect(z.x-camX,z.y-camY,z.w,z.h);
        // Fusion Tileset / 01 Grassland: tile de grama original em grade 32px.
        if(z.id==="forest"&&atlasReady){
          const tile=32,startX=Math.floor(Math.max(z.x,camX)/tile)*tile,startY=Math.floor(Math.max(z.y,camY)/tile)*tile;
          const endX=Math.min(z.x+z.w,camX+canvas.width),endY=Math.min(z.y+z.h,camY+canvas.height);
          for(let wy=startY;wy<endY+tile;wy+=tile)for(let wx=startX;wx<endX+tile;wx+=tile)ctx.drawImage(atlas,0,0,32,32,wx-camX,wy-camY,32,32);
        }
      });
      // Textura de chão determinística para os biomas de gelo e cinzas.
      if(zone.id!=="forest"){
        const tile=64,startX=Math.floor(camX/tile)*tile,startY=Math.floor(camY/tile)*tile;
        for(let wy=startY;wy<camY+canvas.height+tile;wy+=tile)for(let wx=startX;wx<camX+canvas.width+tile;wx+=tile){
          const r=seeded(wx*17+wy*31+(zone.id==="ice"?701:1901))(),x=wx-camX,y=wy-camY;
          if(zone.id==="ice"){
            ctx.fillStyle=r>.62?"#a7cbd0":r>.3?"#91bec8":"#83b1be";ctx.globalAlpha=.26;ctx.fillRect(x+2,y+3,60,58);ctx.globalAlpha=1;
            ctx.fillStyle="#e7f5f0";ctx.globalAlpha=.28;ctx.beginPath();ctx.moveTo(x+7,y+9);ctx.lineTo(x+27,y+6);ctx.lineTo(x+45,y+19);ctx.lineTo(x+22,y+24);ctx.closePath();ctx.fill();ctx.globalAlpha=1;
            ctx.strokeStyle="#e4f5f1";ctx.globalAlpha=.42;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+12,y+17);ctx.lineTo(x+24+r*18,y+25);ctx.lineTo(x+19,y+42);ctx.stroke();ctx.beginPath();ctx.moveTo(x+34,y+28);ctx.lineTo(x+49,y+39);ctx.lineTo(x+55,y+52);ctx.stroke();ctx.globalAlpha=1;
            if(r>.78){ctx.fillStyle="#f2ffff";ctx.fillRect(x+38,y+12,4,4);ctx.fillRect(x+42,y+16,2,2);ctx.fillRect(x+10,y+45,3,3);}
          }else{
            ctx.fillStyle=r>.65?"#74463a":r>.32?"#5c3c39":"#49343a";ctx.globalAlpha=.42;ctx.fillRect(x+2,y+3,60,58);ctx.globalAlpha=1;
            ctx.fillStyle="#302c31";ctx.beginPath();ctx.moveTo(x+5,y+11);ctx.lineTo(x+31,y+4);ctx.lineTo(x+59,y+18);ctx.lineTo(x+44,y+34);ctx.lineTo(x+12,y+29);ctx.closePath();ctx.fill();
            ctx.strokeStyle="#d47a45";ctx.globalAlpha=.58;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+8,y+48);ctx.lineTo(x+22,y+31);ctx.lineTo(x+34,y+38);ctx.lineTo(x+51,y+12);ctx.stroke();ctx.globalAlpha=1;
            if(r>.76){ctx.fillStyle="#f3a04b";ctx.fillRect(x+28,y+27,6,4);ctx.fillRect(x+49,y+42,4,3);}
          }
        }
      }
      // Hand-authored Eldergreen terrain: meadows, winding roads, creek and clearings.
      if(zone.id==="forest"){
        const p=eldergreenMap.palette;ctx.fillStyle=p.meadow;ctx.fillRect(-camX,-camY,1600,3000);
        // Chão em pequenos mosaicos orgânicos: manchas de grama, musgo e terra.
        const groundTile=32,gx0=Math.floor(camX/groundTile)*groundTile,gy0=Math.floor(camY/groundTile)*groundTile;
        for(let gy=gy0;gy<camY+canvas.height+groundTile;gy+=groundTile)for(let gx=gx0;gx<camX+canvas.width+groundTile;gx+=groundTile){
          const rr=seeded(gx*19+gy*43+912)(),tx=gx-camX,ty=gy-camY;
          if(rr>.34){ctx.fillStyle=rr>.82?"#8eb36a":rr>.58?"#779f5a":"#5f894d";ctx.globalAlpha=.18+rr*.12;ctx.fillRect(tx+3,ty+4,18+rr*10,12+rr*8);ctx.globalAlpha=1;}
          if(rr<.16){ctx.fillStyle="#b5c77a";ctx.globalAlpha=.65;ctx.fillRect(tx+8,ty+10,2,2);ctx.fillRect(tx+12,ty+14,2,2);ctx.globalAlpha=1;}
        }
        eldergreenMap.clearings.forEach(c=>{ctx.fillStyle=p.clearing;ctx.beginPath();ctx.ellipse(c.x-camX,c.y-camY,c.rx,c.ry,0,0,Math.PI*2);ctx.fill();});
        const strokePath=(points,width,color)=>{ctx.beginPath();points.forEach((pt,i)=>{const x=pt[0]-camX,y=pt[1]-camY;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});ctx.lineCap="round";ctx.lineJoin="round";ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();};
        eldergreenMap.water.forEach(w=>{if(w.points)strokePath(w.points,w.width+12,p.waterLight);else{ctx.fillStyle=p.waterLight;ctx.beginPath();ctx.ellipse(w.x-camX,w.y-camY,w.rx+7,w.ry+7,0,0,Math.PI*2);ctx.fill();}});
        eldergreenMap.water.forEach(w=>{if(w.points)strokePath(w.points,w.width,p.water);else{ctx.fillStyle=p.water;ctx.beginPath();ctx.ellipse(w.x-camX,w.y-camY,w.rx,w.ry,0,0,Math.PI*2);ctx.fill();}});
        // Reflexos e pequenas ondulações dão leitura de água corrente.
        eldergreenMap.water.forEach((w,wi)=>{ctx.save();ctx.globalAlpha=.38;ctx.strokeStyle="#b6dfd1";ctx.lineWidth=3;if(w.points){for(let k=1;k<w.points.length;k++){const a=w.points[k-1],b=w.points[k],mx=(a[0]+b[0])/2-camX,my=(a[1]+b[1])/2-camY;if(mx>-80&&my>-80&&mx<canvas.width+80&&my<canvas.height+80){ctx.beginPath();ctx.moveTo(mx-11,my-4+wi*3);ctx.lineTo(mx+12,my+2+wi*3);ctx.stroke();}}}else{for(let k=0;k<5;k++){ctx.beginPath();ctx.ellipse(w.x-camX+(k-2)*27,w.y-camY+(k%2)*23,17,5,0,0,Math.PI*2);ctx.stroke();}}ctx.restore();});
        eldergreenMap.paths.forEach(path=>{strokePath(path.points,path.width+22,p.roadEdge);strokePath(path.points,path.width,p.road);});
        // Cascalho e marcas de roda ao longo das estradas.
        eldergreenMap.paths.forEach((path,pi)=>{for(let k=0;k<path.points.length-1;k++){const a=path.points[k],b=path.points[k+1],steps=Math.max(2,Math.floor(Math.hypot(b[0]-a[0],b[1]-a[1])/38));for(let q=0;q<steps;q++){const t=q/steps,wx=a[0]+(b[0]-a[0])*t,wy=a[1]+(b[1]-a[1])*t,px=wx-camX,py=wy-camY;if(px<-30||py<-30||px>canvas.width+30||py>canvas.height+30)continue;const n=seeded(Math.floor(wx*7+wy*13+pi*99))();ctx.fillStyle=n>.5?"#d2b98a":"#806d4d";ctx.globalAlpha=.5;ctx.fillRect(px-10+n*20,py-12+n*24,2,2);ctx.globalAlpha=1;}}});
        let seed=eldergreenMap.props.treeSeed;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
        for(let i=0;i<eldergreenMap.props.treeCount;i++){const x=35+rand()*1530,y=35+rand()*2930;const forest=eldergreenMap.forests.find(f=>x>=f.x&&x<=f.x+f.w&&y>=f.y&&y<=f.y+f.h);if(!forest||rand()>forest.density||insideSafe(x,y)||eldergreenMap.clearings.some(c=>Math.hypot((x-c.x)/c.rx,(y-c.y)/c.ry)<1.12)||eldergreenMap.paths.some(p=>{for(let j=1;j<p.points.length;j++){const a=p.points[j-1],b=p.points[j],dx=b[0]-a[0],dy=b[1]-a[1],t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy),0,1);if(Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)<p.width*.72)return true;}return false;}))continue;const sx=x-camX,sy=y-camY;if(sx<-45||sy<-55||sx>canvas.width+45||sy>canvas.height+55)continue;if(atlasReady)drawAtlasTree(ctx,atlas,sx,sy,Math.floor(rand()*6),.9+rand()*.35);else drawTree(ctx,sx,sy,Math.floor(rand()*6),.9+rand()*.35);}
        for(let i=0;i<eldergreenMap.props.rockCount;i++){const x=(i*173+91)%1560,y=(i*239+47)%2960,sx=x-camX,sy=y-camY;if(sx<0||sy<0||sx>canvas.width||sy>canvas.height||insideSafe(x,y))continue;drawRock(ctx,sx,sy,i);}
        for(let i=0;i<eldergreenMap.props.flowerCount;i++){const clearing=eldergreenMap.clearings[i%eldergreenMap.clearings.length];const angle=i*2.399963;const spread=.25+((i*37)%71)/100;const x=clearing.x+Math.cos(angle)*clearing.rx*spread,y=clearing.y+Math.sin(angle)*clearing.ry*spread;if(insideSafe(x,y))continue;const sx=x-camX,sy=y-camY;if(sx<-8||sy<-8||sx>canvas.width+8||sy>canvas.height+8)continue;ctx.fillStyle=i%3===0?"#f2d77d":i%3===1?"#e7a7a2":"#d7d9a0";for(let petal=0;petal<4;petal++){const px=sx+Math.cos(petal*Math.PI/2)*2,py=sy+Math.sin(petal*Math.PI/2)*2;ctx.fillRect(px-1,py-1,3,3);}ctx.fillStyle="#6a633d";ctx.fillRect(sx,sy,2,2);}
        eldergreenMap.landmarks.forEach(mark=>{const x=mark.x-camX,y=mark.y-camY;if(x<-100||y<-100||x>canvas.width+100||y>canvas.height+100)return;ctx.save();ctx.textAlign="center";ctx.font="bold 10px monospace";ctx.fillStyle="#203328";if(mark.type==="mill"){ctx.fillRect(x-25,y-19,50,38);ctx.fillStyle="#bca77a";ctx.fillRect(x-20,y-15,40,29);ctx.strokeStyle="#5a4b37";ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x-23,y-20);ctx.lineTo(x,y-38);ctx.lineTo(x+23,y-20);ctx.stroke();}else if(mark.type==="ruin"){ctx.fillRect(x-30,y-18,13,36);ctx.fillRect(x+17,y-28,13,46);ctx.fillRect(x-17,y-24,34,8);}else if(mark.type==="camp"){ctx.fillStyle="#6c4a32";ctx.beginPath();ctx.moveTo(x,y-23);ctx.lineTo(x-25,y+15);ctx.lineTo(x+25,y+15);ctx.fill();ctx.fillStyle="#d0aa69";ctx.fillRect(x-3,y-2,6,17);}else{ctx.fillStyle="#315d3b";for(let j=0;j<5;j++){ctx.beginPath();ctx.arc(x+Math.cos(j*1.256)*23,y+Math.sin(j*1.256)*18,16,0,Math.PI*2);ctx.fill();}}ctx.fillStyle="#fff4d2";ctx.strokeStyle="#253b2c";ctx.lineWidth=3;ctx.strokeText(mark.name,x,y+47);ctx.fillText(mark.name,x,y+47);ctx.restore();});
      }else{
        const rng=seeded(zone.id==="ice"?702:1902);ctx.save();ctx.globalAlpha=.23;for(let i=0;i<260;i++){const wx=zone.x+rng()*zone.w,wy=rng()*WORLD.h,sx=wx-camX,sy=wy-camY;if(sx<0||sy<0||sx>canvas.width||sy>canvas.height)continue;ctx.fillStyle=zone.id==="ice"?(i%3?"#e8f7f5":"#4c8290"):(i%3?"#382f32":"#e18a55");ctx.fillRect(Math.round(sx),Math.round(sy),i%4+2,i%4+2);}ctx.globalAlpha=.16;ctx.strokeStyle=zone.dark;ctx.lineWidth=2;for(let x=zone.x;x<zone.x+zone.w;x+=96){ctx.beginPath();ctx.moveTo(x-camX,0);ctx.lineTo(x-camX,canvas.height);ctx.stroke();}for(let y=0;y<WORLD.h;y+=96){ctx.beginPath();ctx.moveTo(0,y-camY);ctx.lineTo(canvas.width,y-camY);ctx.stroke();}ctx.restore();}
      // Hearthome rebuilt with Fusion Tileset architecture, tiled paths and a lived-in village plan.
      const sx=SAFE.x-camX,sy=SAFE.y-camY,sw=SAFE.w,sh=SAFE.h;
      ctx.fillStyle="#394c36";ctx.fillRect(sx,sy,sw,sh);
      if(atlasReady){for(let gy=Math.floor(SAFE.y/32)*32;gy<SAFE.y+sh;gy+=32)for(let gx=Math.floor(SAFE.x/32)*32;gx<SAFE.x+sw;gx+=32)ctx.drawImage(atlas,0,0,32,32,gx-camX,gy-camY,32,32);}
      ctx.fillStyle="rgba(35,49,34,.28)";ctx.fillRect(sx+20,sy+20,sw-40,sh-40);
      const villagePath=(pts,width)=>{ctx.beginPath();pts.forEach((pt,i)=>{const x=pt[0]-camX,y=pt[1]-camY;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});ctx.lineCap="round";ctx.lineJoin="round";ctx.strokeStyle="#6f6249";ctx.lineWidth=width+12;ctx.stroke();ctx.strokeStyle="#bca77d";ctx.lineWidth=width;ctx.stroke();ctx.strokeStyle="#d7c79e";ctx.lineWidth=2;ctx.setLineDash([3,13]);ctx.stroke();ctx.setLineDash([]);};
      villagePath([[SAFE.x+sw/2,SAFE.y+sh-5],[SAFE.x+sw/2,SAFE.y+sh*.70],[SAFE.x+sw/2,SAFE.y+sh*.48],[SAFE.x+sw/2,SAFE.y+sh*.18]],78);
      villagePath([[SAFE.x+sw*.18,SAFE.y+sh*.54],[SAFE.x+sw*.82,SAFE.y+sh*.54]],58);
      villagePath([[SAFE.x+sw*.20,SAFE.y+sh*.54],[SAFE.x+sw*.20,SAFE.y+sh*.30]],42);
      villagePath([[SAFE.x+sw*.80,SAFE.y+sh*.54],[SAFE.x+sw*.80,SAFE.y+sh*.30]],42);
      const plazaX=SAFE.x+sw/2,plazaY=SAFE.y+sh*.49;
      ctx.fillStyle="#76694f";ctx.beginPath();ctx.ellipse(plazaX-camX,plazaY-camY,116,82,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#b9a57a";ctx.beginPath();ctx.ellipse(plazaX-camX,plazaY-camY,108,74,0,0,Math.PI*2);ctx.fill();
      for(let row=-3;row<=3;row++)for(let col=-5;col<=5;col++){const px=plazaX-camX+col*18+(row%2)*8,py=plazaY-camY+row*16;if(Math.hypot((px-(plazaX-camX))/108,(py-(plazaY-camY))/74)<.92){ctx.fillStyle=(row+col)%3===0?"#cbbb91":"#a9956d";ctx.globalAlpha=.45;ctx.fillRect(px,py,13,9);ctx.globalAlpha=1;}}
      ctx.fillStyle="#514c3d";ctx.fillRect(plazaX-camX-29,plazaY-camY-23,58,48);ctx.fillStyle="#d3c49a";ctx.fillRect(plazaX-camX-25,plazaY-camY-27,50,48);ctx.fillStyle="#527e79";ctx.fillRect(plazaX-camX-17,plazaY-camY-19,34,32);ctx.fillStyle="#8fc0b0";ctx.fillRect(plazaX-camX-12,plazaY-camY-15,24,23);ctx.fillStyle="#5b3f2c";ctx.fillRect(plazaX-camX-4,plazaY-camY-48,8,22);ctx.fillRect(plazaX-camX-27,plazaY-camY-49,54,6);
      const drawFusionHouse=(wx,wy,flip=0,scale=1)=>{const x=wx-camX,y=wy-camY,w=190*scale,h=188*scale;ctx.save();ctx.translate(x,y);if(flip)ctx.scale(-1,1);ctx.fillStyle="rgba(24,34,27,.42)";ctx.beginPath();ctx.ellipse(0,h*.83,w*.48,15*scale,0,0,Math.PI*2);ctx.fill();if(villageAtlasReady){ctx.imageSmoothingEnabled=false;ctx.drawImage(villageAtlas,32,0,32,32,-w*.53,-h*.80,w*1.06,h*.52);ctx.drawImage(villageAtlas,32,32,32,32,-w*.43,-h*.38,w*.86,h*.53);ctx.drawImage(villageAtlas,0,32,32,32,-w*.39,-h*.29,w*.78,h*.38);ctx.fillStyle="#533a2c";ctx.fillRect(-w*.075,-h*.18,w*.15,h*.33);ctx.fillStyle="#c49b63";ctx.fillRect(-w*.052,-h*.15,w*.104,h*.30);ctx.fillStyle="#f0d18b";ctx.fillRect(w*.035,-h*.02,3*scale,3*scale);}else{ctx.fillStyle="#79543b";ctx.fillRect(-w*.38,-h*.42,w*.76,h*.42);ctx.fillStyle="#75483a";ctx.fillRect(-w*.48,-h*.72,w*.96,h*.28);}ctx.restore();};
      drawFusionHouse(SAFE.x+sw*.20,SAFE.y+sh*.34,0,1.05);
      drawFusionHouse(SAFE.x+sw*.80,SAFE.y+sh*.34,1,1.05);
      drawFusionHouse(SAFE.x+sw*.50,SAFE.y+sh*.13,0,.92);
      const fence=(x1,y1,x2,y2)=>{ctx.strokeStyle="#5b422f";ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(x1-camX,y1-camY);ctx.lineTo(x2-camX,y2-camY);ctx.stroke();ctx.strokeStyle="#c09a61";ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x1-camX,y1-camY-3);ctx.lineTo(x2-camX,y2-camY-3);ctx.stroke();const n=Math.max(2,Math.floor(Math.hypot(x2-x1,y2-y1)/24));for(let i=0;i<=n;i++){const t=i/n,x=x1+(x2-x1)*t,y=y1+(y2-y1)*t;ctx.fillStyle="#684a31";ctx.fillRect(x-camX-3,y-camY-11,6,18);ctx.fillStyle="#d1ae73";ctx.fillRect(x-camX-2,y-camY-11,4,3);}};
      fence(SAFE.x+65,SAFE.y+sh*.39,SAFE.x+sw*.29,SAFE.y+sh*.39);fence(SAFE.x+sw*.71,SAFE.y+sh*.39,SAFE.x+sw-65,SAFE.y+sh*.39);
      const garden=(cx,cy)=>{ctx.fillStyle="#4d623b";ctx.fillRect(cx-camX-37,cy-camY-24,74,48);ctx.strokeStyle="#c3a16b";ctx.lineWidth=5;ctx.strokeRect(cx-camX-37,cy-camY-24,74,48);for(let i=0;i<8;i++){ctx.fillStyle=i%3===0?"#e9c77c":i%3===1?"#d98e89":"#8eae63";ctx.fillRect(cx-camX-27+(i%4)*17,cy-camY-13+Math.floor(i/4)*20,7,7);ctx.fillStyle="#456d43";ctx.fillRect(cx-camX-25+(i%4)*17,cy-camY-6+Math.floor(i/4)*20,3,6);}};
      garden(SAFE.x+sw*.13,SAFE.y+sh*.70);garden(SAFE.x+sw*.87,SAFE.y+sh*.70);
      const post=(x,y)=>{ctx.fillStyle="#4a3729";ctx.fillRect(x-camX-3,y-camY-22,6,28);ctx.fillStyle="#d6bd7b";ctx.fillRect(x-camX-9,y-camY-28,18,9);ctx.fillStyle="#f4d995";ctx.fillRect(x-camX-5,y-camY-25,10,4);};
      post(SAFE.x+sw*.12,SAFE.y+sh*.52);post(SAFE.x+sw*.88,SAFE.y+sh*.52);post(SAFE.x+sw*.50,SAFE.y+sh*.88);
      ctx.fillStyle="#694c35";ctx.fillRect(SAFE.x+sw*.36-camX,SAFE.y+sh*.76-camY,54,8);ctx.fillRect(SAFE.x+sw*.36-camX+5,SAFE.y+sh*.76-camY+7,5,8);ctx.fillRect(SAFE.x+sw*.36-camX+44,SAFE.y+sh*.76-camY+7,5,8);
      ctx.fillStyle="#3c3027";ctx.fillRect(sx+sw/2-76,sy+sh-27,152,15);ctx.fillStyle="#b18a55";ctx.fillRect(sx+sw/2-70,sy+sh-31,140,8);ctx.fillRect(sx+sw/2-70,sy+sh-31,8,31);ctx.fillRect(sx+sw/2+62,sy+sh-31,8,31);
      ctx.fillStyle="#fff0c5";ctx.textAlign="center";ctx.font="bold 18px monospace";ctx.fillText("HEARTHOME",sx+sw/2,sy+sh*.08);ctx.font="12px monospace";ctx.fillText("REFÚGIO SEGURO",sx+sw/2,sy+sh*.64);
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
    return()=>{cancelAnimationFrame(raf);atlas.onload=null;villageAtlas.onload=null;window.removeEventListener("keydown",keydown);window.removeEventListener("keyup",keyup);canvas.removeEventListener("pointerdown",click);};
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
