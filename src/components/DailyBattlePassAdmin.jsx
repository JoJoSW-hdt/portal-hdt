import React, { useEffect, useState } from "react";
import { CalendarDays, Pencil, Save, Sparkles } from "lucide-react";

const blank = () => ({ id:null,title:"",description:"",starts_on:new Date().toLocaleDateString("en-CA"),ends_on:new Date(Date.now()+30*86400000).toLocaleDateString("en-CA"),daily_exp:[25,35,45,55,65,80,100],final_badge_id:"",is_active:false });

export default function DailyBattlePassAdmin({supabase,badges,onMessage,onRefresh}) {
  const [passes,setPasses]=useState([]),[form,setForm]=useState(blank),[busy,setBusy]=useState(false);
  async function load(){const {data,error}=await supabase.from("daily_battle_passes").select("*").order("created_at",{ascending:false});if(error)onMessage(error.message);else setPasses(data||[]);}
  useEffect(()=>{load();},[]);
  function edit(item){setForm({...item,daily_exp:[...(item.daily_exp||[0,0,0,0,0,0,0])]});window.scrollTo({top:0,behavior:"smooth"});}
  async function save(e){e.preventDefault();setBusy(true);try{const {error}=await supabase.rpc("admin_save_daily_battle_pass",{p_pass_id:form.id,p_title:form.title,p_description:form.description,p_starts_on:form.starts_on,p_ends_on:form.ends_on,p_daily_exp:form.daily_exp.map(Number),p_final_badge_id:form.final_badge_id,p_is_active:form.is_active});if(error)throw error;onMessage("Passe de Presença salvo.");setForm(blank());await load();onRefresh?.();}catch(error){onMessage(error.message);}finally{setBusy(false);}}
  const update=(key,value)=>setForm(current=>({...current,[key]:value}));
  return <section className="content">
    <div className="panel"><div className="panel-heading"><div><h3>{form.id?"Editar Passe de Presença":"Criar Passe de Presença"}</h3><p>Configure o período, EXP em todos os sete dias e a badge extra do sétimo resgate.</p></div><CalendarDays/></div>
      <form className="badge-form" onSubmit={save}>
        <label>Nome do passe<input required minLength="2" maxLength="70" value={form.title} onChange={e=>update("title",e.target.value)} placeholder="Ex.: Jornada dos Heróis"/></label>
        <label>Descrição<input maxLength="240" value={form.description} onChange={e=>update("description",e.target.value)} placeholder="Uma breve mensagem para os aventureiros"/></label>
        <div className="rank-fields"><label>Início<input type="date" required value={form.starts_on} onChange={e=>update("starts_on",e.target.value)}/></label><label>Encerramento<input type="date" required min={form.starts_on} value={form.ends_on} onChange={e=>update("ends_on",e.target.value)}/></label></div>
        <h4 className="pass-admin-subtitle">EXP diária</h4>
        <div className="rank-fields">{form.daily_exp.map((amount,index)=><label key={index}>Dia {index+1} · EXP<input type="number" min="0" max="100000" required value={amount} onChange={e=>update("daily_exp",form.daily_exp.map((v,i)=>i===index?e.target.value:v))}/></label>)}</div>
        <label>Badge extra do sétimo dia<select required value={form.final_badge_id} onChange={e=>update("final_badge_id",e.target.value)}><option value="">Selecione a badge exclusiva</option>{badges.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="permission-option"><input type="checkbox" checked={form.is_active} onChange={e=>update("is_active",e.target.checked)}/> Passe ativo (aparece na página inicial dentro do período configurado)</label>
        <div className="form-actions"><button className="primary-btn" disabled={busy||!badges.length}><Save size={15}/> {busy?"Salvando...":"Salvar passe"}</button><button type="button" className="outline-btn" onClick={()=>setForm(blank())}>Novo / limpar</button></div>
      </form>
    </div>
    <div className="panel"><div className="panel-heading"><div><h3>Passes cadastrados</h3><p>Somente um passe pode ficar ativo por vez. O sistema respeita automaticamente as datas.</p></div><Sparkles/></div>
      {passes.length?passes.map(item=><div className="admin-badge-row" key={item.id}><div><strong>{item.title}</strong><span>{item.starts_on} até {item.ends_on} · {item.is_active?"Ativo":"Inativo"}</span><p>{item.daily_exp.map((v,i)=>`D${i+1}: ${v} EXP`).join(" · ")} · Dia 7: EXP + badge</p></div><button className="icon-btn" onClick={()=>edit(item)} aria-label="Editar passe"><Pencil/></button></div>):<p className="empty-copy">Nenhum passe criado ainda.</p>}
    </div>
  </section>;
}