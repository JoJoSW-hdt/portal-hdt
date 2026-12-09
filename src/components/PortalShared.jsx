import React from "react";
import { CalendarDays, Leaf, Swords, UserRound, X, Youtube, Instagram, Twitch, Facebook, Globe, AtSign } from "lucide-react";
import { cleanHtml } from "../RichTextEditor";

export const roleNames={founder:"Fundador",moderator:"Moderador",member:"Membro"};
export const rarityNames={comum:"Comum",incomum:"Incomum",rara:"Rara",epica:"Épica",lendaria:"Lendária",mitica:"Mítica"};
export const rarityOrder=["comum","incomum","rara","epica","lendaria","mitica"];

export function Brand(){return <div className="brand"><div className="brand-mark"><Swords size={27}/></div><div><strong>HERÓIS DO TEMPO</strong><small>PORTAL DA COMUNIDADE</small></div></div>}

export function ConfigNotice(){return <main className="setup-wrap"><div className="setup-card"><Brand/><div className="setup-emblem"><Leaf size={34}/></div><h1>O portal está pronto para ser conectado.</h1><p>Conecte o projeto ao Supabase para ativar os perfis, o catálogo de badges e o painel administrativo.</p><ol><li>Crie um projeto gratuito no Supabase.</li><li>Execute todo o arquivo <code>supabase/schema.sql</code> no SQL Editor.</li><li>Preencha as variáveis de ambiente descritas no README.</li><li>Rode <code>npm install</code> e <code>npm run dev</code>.</li></ol></div></main>}

export function BadgeTile({award,onClick}){const b=award.badges||award;return <button className={`badge-tile rarity-${b.rarity}`} onClick={()=>onClick(award)} title={b.name}><img src={b.image_url} alt=""/><span>{b.name}</span></button>}

export function BadgeModal({award,onClose}){if(!award)return null;const b=award.badges||award;return <div className="modal-backdrop" onClick={onClose}><div className="badge-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={onClose}><X/></button><div className={`badge-art rarity-${b.rarity}`}><img src={b.image_url} alt={b.name}/></div><span className={`rarity-label rarity-text-${b.rarity}`}>{rarityNames[b.rarity]}</span><h2>{b.name}</h2><p>{b.description||"Uma conquista especial dos Heróis do Tempo."}</p>{award.granted_at&&<div className="earned-date"><CalendarDays size={16}/>Conquistada em {new Date(award.granted_at).toLocaleDateString("pt-BR")}</div>}</div></div>}

export function EventCard({event}){return <article className="event-card"><div className="event-card-date"><CalendarDays size={17}/><span>{new Date(event.starts_at).toLocaleDateString("pt-BR",{day:"2-digit",month:"short",year:"numeric"})}</span><strong>{new Date(event.starts_at).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}</strong></div><div className="event-card-content"><span className="eyebrow">{event.event_type||"EVENTO"}</span><h3>{event.title}</h3>{event.summary&&<p>{event.summary}</p>}{event.location&&<small>Local: {event.location}</small>}<div className="post-rich-content" dangerouslySetInnerHTML={{__html:cleanHtml(event.description_html||"")}}/>{event.has_badge_reward&&<div className="event-reward">{event.badges?.image_url&&<img src={event.badges.image_url} alt=""/>}<span><strong>Premiação com badge</strong>{event.badges?.name||event.reward_description||"Detalhes da premiação no evento"}</span></div>}</div></article>}

export function Stat({icon,label,value}){return <div className="stat-card"><div className="stat-icon">{icon}</div><div><span>{label}</span><strong>{value}</strong></div></div>}

export function featuredAwards(member, awards, limit=5){
 const ordered=[...awards].sort((a,b)=>new Date(b.granted_at||0)-new Date(a.granted_at||0));
 if(!Array.isArray(member?.featured_badge_ids))return ordered.slice(0,limit);
 const byId=new Map(awards.map(award=>[award.id,award]));
 return member.featured_badge_ids.map(id=>byId.get(id)).filter(Boolean).slice(0,limit);
}

export function ProfilePreview({member,awards,onBadge}){
 const highlighted=featuredAwards(member,awards,5);
 return <div className="profile-preview"><div className="profile-identity">{member.avatar_url?<img className="profile-avatar" src={member.avatar_url}/>:<div className="profile-avatar placeholder"><UserRound/></div>}<div><h3>{member.display_name}</h3><div className="member-title-tags">{["founder","moderator"].includes(member.role)&&<span className="member-role-tag">{roleNames[member.role]}</span>}{member.community_ranks?.name&&<span className="member-rank-tag" style={{color:member.community_ranks.color,borderColor:member.community_ranks.color}}>{member.community_ranks.name}</span>}</div><span>{member.discord_handle?`Discord: ${member.discord_handle}`:"Discord não informado"}</span><p>{member.tagline||"Uma nova jornada começa a cada encontro."}</p><strong className="exp-total">{Number(member.exp_total||0).toLocaleString("pt-BR")} EXP</strong>
    {Object.values(member.social_links||{}).some(value=>typeof value==="string"&&value.trim().startsWith("https://"))&&<div className="profile-social-icons">{[
      ["youtube","YouTube",Youtube],["instagram","Instagram",Instagram],["twitch","Twitch",Twitch],
      ["facebook","Facebook",Facebook],["x","X",AtSign],["website","Site pessoal",Globe]
    ].filter(([key])=>typeof member.social_links?.[key]==="string"&&member.social_links[key].trim().startsWith("https://")).map(([key,label,Icon])=><a key={key} href={member.social_links[key].trim()} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}><Icon size={19}/></a>)}</div>}
    </div></div><h4>Badges em destaque</h4><div className="badge-grid">{highlighted.map(a=><BadgeTile key={a.id} award={a} onClick={onBadge}/>)}</div>{!highlighted.length&&<p className="empty-copy">Nenhuma badge destacada.</p>}</div>;
}

export function PublicMember({member,awards,onBadge,onProfile,showProfileAction=false}){
 const highlighted=featuredAwards(member,awards,4);
 return <article className="member-card"><div className="member-card-top">{member.avatar_url?<img className="avatar large avatar-img" src={member.avatar_url}/>:<div className="avatar large">{member.display_name?.slice(0,1)||"H"}</div>}<div className="member-title-tags">{["founder","moderator"].includes(member.role)&&<span className="member-role-tag">{roleNames[member.role]}</span>}<span className="member-rank-tag" style={{color:member.community_ranks?.color||"#9CA3AF",borderColor:member.community_ranks?.color||"#9CA3AF"}}>{member.community_ranks?.name||"Aventureiro"}</span></div></div><h4>{member.display_name}</h4><span className="handle">{member.discord_handle?`Discord: ${member.discord_handle}`:"Aventureiro"}</span><p>{member.tagline||"Uma nova jornada começa a cada encontro."}</p>{Object.values(member.social_links||{}).some(value=>typeof value==="string"&&value.trim().startsWith("https://"))&&<div className="profile-social-icons">{[["youtube","YouTube",Youtube],["instagram","Instagram",Instagram],["twitch","Twitch",Twitch],["facebook","Facebook",Facebook],["x","X",AtSign],["website","Site pessoal",Globe]].filter(([key])=>typeof member.social_links?.[key]==="string"&&member.social_links[key].trim().startsWith("https://")).map(([key,label,Icon])=><a key={key} href={member.social_links[key].trim()} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}><Icon size={17}/></a>)}</div>}{showProfileAction&&<button className="view-profile-btn" onClick={()=>onProfile?.(member)}>Ver perfil completo →</button>}<div className="member-badges-mini">{highlighted.map(a=><button key={a.id} onClick={()=>onBadge(a)} title={a.badges?.name}><img src={a.badges?.image_url}/></button>)}</div></article>;
}

export function BadgeCatalog({badges}){return <div className="catalog-grid">{badges.map(b=><article className={`catalog-card rarity-${b.rarity}`} key={b.id}><div className="catalog-art"><img src={b.image_url} alt={b.name}/></div><span className={`rarity-label rarity-text-${b.rarity}`}>{rarityNames[b.rarity]}</span><h3>{b.name}</h3><p>{b.description}</p></article>)}</div>}
