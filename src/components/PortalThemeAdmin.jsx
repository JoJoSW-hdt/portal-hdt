import React, { useEffect, useState } from "react";
import { CalendarClock, Snowflake, Palette, Save } from "lucide-react";

function toLocalInput(value){if(!value)return "";const d=new Date(value);const local=new Date(d.getTime()-d.getTimezoneOffset()*60000);return local.toISOString().slice(0,16)}
export default function PortalThemeAdmin({supabase,settings,onSaved,onMessage}){
 const [theme,setTheme]=useState(settings?.theme_key||"default");
 const [enabled,setEnabled]=useState(!!settings?.enabled);
 const [mode,setMode]=useState(settings?.activation_mode||"manual");
 const [startsAt,setStartsAt]=useState(toLocalInput(settings?.starts_at));
 const [endsAt,setEndsAt]=useState(toLocalInput(settings?.ends_at));
 const [busy,setBusy]=useState(false);
 useEffect(()=>{setTheme(settings?.theme_key||"default");setEnabled(!!settings?.enabled);setMode(settings?.activation_mode||"manual");setStartsAt(toLocalInput(settings?.starts_at));setEndsAt(toLocalInput(settings?.ends_at))},[settings]);
 async function save(e){e.preventDefault();if(mode==="automatic"&&enabled&&(!startsAt||!endsAt||new Date(endsAt)<=new Date(startsAt))){onMessage("Defina um período válido para ativação automática.");return}setBusy(true);try{const payload={theme_key:theme,enabled,activation_mode:mode,starts_at:startsAt?new Date(startsAt).toISOString():null,ends_at:endsAt?new Date(endsAt).toISOString():null};const {error}=await supabase.rpc("admin_save_portal_theme",{p_theme_key:payload.theme_key,p_enabled:payload.enabled,p_activation_mode:payload.activation_mode,p_starts_at:payload.starts_at,p_ends_at:payload.ends_at});if(error)throw error;onSaved({...payload,id:true});onMessage("Aparência do portal salva com sucesso.");}catch(error){onMessage(error.message||"Não foi possível salvar a aparência.")}finally{setBusy(false)}}
 return <section className="content">
  <div className="panel"><div className="panel-heading"><div><h3><Palette size={17} style={{verticalAlign:"middle",marginRight:7}}/>Aparência do Portal</h3><p>Ative um visual sazonal para transformar a experiência do Heróis do Tempo.</p></div><Snowflake/></div>
   <div className="themeadmin-preview"><Snowflake size={30}/><div><strong>Especial de Natal</strong><br/><span>Verde pinheiro, vermelho festivo, dourado e detalhes de neve</span></div></div>
   <form className="badge-form" onSubmit={save}>
    <label>Tema<select value={theme} onChange={e=>setTheme(e.target.value)}><option value="default">Clássico Heróis do Tempo</option><option value="christmas">Natal — Especial de fim de ano</option></select></label>
    <label className="themeadmin-toggle"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/> Tema sazonal habilitado</label>
    <div className="themeadmin-grid"><label>Modo de ativação<select value={mode} onChange={e=>setMode(e.target.value)}><option value="manual">Manual — eu ativo e desativo</option><option value="automatic">Automático — por período</option></select></label><div><span className="themeadmin-help">No modo automático, o tema só aparece dentro do intervalo configurado. Fora dele, o portal volta ao visual clássico sozinho.</span></div></div>
    {mode==="automatic"&&<div className="themeadmin-grid"><label><span><CalendarClock size={14} style={{verticalAlign:"middle",marginRight:5}}/>Início</span><input type="datetime-local" value={startsAt} onChange={e=>setStartsAt(e.target.value)} required={enabled}/></label><label><span><CalendarClock size={14} style={{verticalAlign:"middle",marginRight:5}}/>Fim</span><input type="datetime-local" value={endsAt} onChange={e=>setEndsAt(e.target.value)} required={enabled}/></label></div>}
    <p className="themeadmin-help">A configuração é global: vale para visitantes, membros e painel administrativo. A troca é sincronizada para todos e o portal verifica o agendamento automaticamente.</p>
    <button className="primary-btn" disabled={busy}><Save size={16} style={{verticalAlign:"middle",marginRight:7}}/>{busy?"Salvando...":"Salvar aparência"}</button>
   </form>
  </div>
 </section>
}
