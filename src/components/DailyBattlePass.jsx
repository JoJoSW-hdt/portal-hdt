import React, { useCallback, useEffect, useState } from "react";
import { CalendarCheck, Gift, Sparkles, X } from "lucide-react";
import "./dailyBattlePass.css";

function todayInBrazil() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export default function DailyBattlePass({ supabase, profile, setShowAuth, setAuthMode, onMessage }) {
  const [pass,setPass]=useState(null),[badge,setBadge]=useState(null),[claims,setClaims]=useState([]);
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[popup,setPopup]=useState(false),[loaded,setLoaded]=useState(false);
  const refresh=useCallback(async()=>{
    setLoading(true);
    try{
      const {data:passes,error}=await supabase.from("daily_battle_passes").select("*").eq("is_active",true).lte("starts_on",todayInBrazil()).gte("ends_on",todayInBrazil()).order("created_at",{ascending:false}).limit(1);
      if(error)throw error;
      const active=passes?.[0]||null;setPass(active);
      if(active){
        const [{data:badgeData,error:badgeError},{data:claimData,error:claimError}]=await Promise.all([
          supabase.from("badges").select("id,name,description,image_url,rarity").eq("id",active.final_badge_id).maybeSingle(),
          profile?supabase.from("daily_battle_pass_claims").select("claim_date,day_number,claimed_at").eq("pass_id",active.id).eq("member_id",profile.id).order("day_number"):Promise.resolve({data:[],error:null}),
        ]);
        if(badgeError)throw badgeError;if(claimError)throw claimError;
        setBadge(badgeData);setClaims(claimData||[]);
        setPopup(Boolean(profile&&(claimData||[]).length<7&&!(claimData||[]).some(item=>item.claim_date===todayInBrazil())));
      }else{setBadge(null);setClaims([]);setPopup(false);}
    }catch(error){onMessage?.(error.message||"Não foi possível carregar o Passe de Presença.");}
    finally{setLoading(false);setLoaded(true);}
  },[supabase,profile?.id,onMessage]);
  useEffect(()=>{refresh();},[refresh]);
  async function claim(){
    if(!profile){setAuthMode?.("login");setShowAuth?.(true);return;}
    setBusy(true);
    try{
      const {data,error}=await supabase.rpc("claim_daily_battle_pass_reward");if(error)throw error;
      const reward=data?.day===7
        ? `+ ${Number(data?.exp||0).toLocaleString("pt-BR")} EXP e ${data.badge_awarded?"badge exclusiva conquistada!":"passe concluído (você já possuía a badge)."}`
        : `+ ${Number(data?.exp||0).toLocaleString("pt-BR")} EXP`;
      onMessage?.(`Dia ${data.day}/7 resgatado. ${reward}`);setPopup(false);await refresh();
    }catch(error){onMessage?.(error.message||"Não foi possível resgatar a recompensa.");}
    finally{setBusy(false);}
  }
  if(loading||!loaded||!pass)return null;
  const completed=claims.length>=7,todayClaimed=claims.some(item=>item.claim_date===todayInBrazil()),nextDay=Math.min(claims.length+1,7);
  const dailyExp=pass.daily_exp||[25,35,45,55,65,80,100];
  return <>
    <section className="daily-pass-card">
      <div className="daily-pass-head"><div><span className="eyebrow">RECOMPENSA DE PRESENÇA</span><h2>{pass.title}</h2><p>{pass.description||"Entre no portal todos os dias e complete os sete marcos."}</p></div><div className="daily-pass-emblem"><CalendarCheck size={30}/><strong>7 DIAS</strong></div></div>
      <div className="daily-pass-track">{Array.from({length:7},(_,index)=>{const day=index+1,claimed=claims.some(item=>item.day_number===day);return <div className={`daily-pass-day ${claimed?"claimed":""} ${!claimed&&day===nextDay?"next":""}`} key={day}><span>DIA {day}</span>{day===7?<Gift size={20}/>:<Sparkles size={18}/>}<strong>{day===7?`+${Number(dailyExp[index]||0)} EXP + BADGE`:`+${Number(dailyExp[index]||0)} EXP`}</strong>{claimed&&<small>Resgatado</small>}</div>;})}</div>
      <div className="daily-pass-footer"><div>{badge?.image_url&&<img src={badge.image_url} alt=""/>}<span><strong>{badge?.name||"Recompensa final"}</strong><small>Dia 7: receba a EXP e também esta badge exclusiva</small></span></div>
        {profile?<button className="primary-btn" disabled={busy||todayClaimed||completed} onClick={claim}>{completed?"Passe concluído":todayClaimed?"Recompensa de hoje resgatada":busy?"Resgatando...":`Resgatar dia ${nextDay}`}</button>:<button className="primary-btn" onClick={claim}>Entrar para participar</button>}
      </div>
    </section>
    {popup&&profile&&!todayClaimed&&<div className="daily-pass-popup-backdrop" role="presentation"><section className="daily-pass-popup" role="dialog" aria-modal="true" aria-labelledby="daily-pass-popup-title">
      <button className="daily-pass-popup-close" onClick={()=>setPopup(false)} aria-label="Fechar"><X size={18}/></button><div className="daily-pass-popup-icon"><Gift size={32}/></div><span className="eyebrow">SUA PRESENÇA VALE RECOMPENSA</span><h2 id="daily-pass-popup-title">Sua recompensa diária está esperando!</h2>
      <p>Você está no dia <strong>{nextDay} de 7</strong> do passe <strong>{pass.title}</strong>.</p>
      <div className="daily-pass-popup-reward">{nextDay===7&&badge?.image_url&&<img src={badge.image_url} alt=""/>}<strong>+{Number(dailyExp[nextDay-1]||0).toLocaleString("pt-BR")} EXP{nextDay===7?" + "+(badge?.name||"badge exclusiva"):""}</strong></div>
      <button className="primary-btn" disabled={busy} onClick={claim}>{busy?"Resgatando...":"Resgatar recompensa"}</button><button className="daily-pass-later" onClick={()=>setPopup(false)}>Depois</button>
    </section></div>}
  </>;
}
