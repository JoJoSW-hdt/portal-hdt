import React, { useEffect, useState } from "react";
import { Clock3 } from "lucide-react";
import { hasSupabaseConfig, supabase } from "./lib/supabase";
import { usePortalSession } from "./hooks/usePortalSession";
import { usePortalData } from "./hooks/usePortalData";
import { usePortalActions } from "./hooks/usePortalActions";
import { usePortalPermissions } from "./hooks/usePortalPermissions";
import { usePortalFormState } from "./hooks/usePortalFormState";
import { usePortalViewState } from "./hooks/usePortalViewState";
import { roleNames, Brand, ConfigNotice } from "./components/PortalShared";
import PublicPortalLayout from "./components/PublicPortalLayout";
import AdminPortalLayout from "./components/AdminPortalLayout";
import AdminPortalContent from "./components/AdminPortalContent";
import PublicPortalContent from "./components/PublicPortalContent";


export default function App(){
 const [themeSettings,setThemeSettings]=useState({theme_key:"default",enabled:false,activation_mode:"manual",starts_at:null,ends_at:null});
 useEffect(()=>{if(!supabase)return;let alive=true;const loadTheme=async()=>{const {data}=await supabase.from("portal_theme_settings").select("*").eq("id",true).maybeSingle();if(alive&&data)setThemeSettings(data)};loadTheme();const timer=setInterval(loadTheme,60000);return()=>{alive=false;clearInterval(timer)}},[]);
 const themeActive=themeSettings.enabled&&themeSettings.theme_key==="christmas"&&(themeSettings.activation_mode==="manual"||(themeSettings.starts_at&&themeSettings.ends_at&&Date.now()>=new Date(themeSettings.starts_at).getTime()&&Date.now()<=new Date(themeSettings.ends_at).getTime()));
 const themeClass=themeActive?"theme-christmas":"";


 const [profile,setProfile]=useState(null),[members,setMembers]=useState([]),[badges,setBadges]=useState([]),[awards,setAwards]=useState([]),[ranks,setRanks]=useState([]),[newsPosts,setNewsPosts]=useState([]),[events,setEvents]=useState([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[showAuth,setShowAuth]=useState(false),[emailUpdatesEnabled,setEmailUpdatesEnabled]=useState(true);
 const {
  authMode,setAuthMode,email,setEmail,password,setPassword,username,setUsername,
  displayName,setDisplayName,discord,setDiscord,tagline,setTagline,socialLinks,setSocialLinks,avatarFile,setAvatarFile,
  editingBadge,setEditingBadge,badgeName,setBadgeName,badgeDesc,setBadgeDesc,
  badgeRarity,setBadgeRarity,badgeExp,setBadgeExp,badgeFile,setBadgeFile,
  grantMember,setGrantMember,grantBadge,setGrantBadge,
 } = usePortalFormState();
 const { view, setView, adminMode, setAdminMode, search, setSearch, selectedBadge, setSelectedBadge, selectedMember, setSelectedMember, pending, filtered } = usePortalViewState(members);
 const [session,setSession]=usePortalSession(supabase,{setAdminMode,setView});

 const { loadPublic, loadProfile } = usePortalData({
  supabase, hasSupabaseConfig, session,
  setMembers, setBadges, setAwards, setRanks, setNewsPosts, setEvents,
  setProfile, setLoading, setMessage,
 });
 const { isAdmin, isFounder, isModerator, canManageEvents, canApprove, canGrant, canPublish, canGrantExp, canEnterAdmin } = usePortalPermissions(profile);
 useEffect(()=>{if(profile)setEmailUpdatesEnabled(profile.email_updates_enabled!==false)},[profile?.id,profile?.email_updates_enabled]);
 const resendConfirmation = async () => {
  const targetEmail = email.trim();
  if (!targetEmail) { setMessage("Informe seu e-mail para reenviar a confirmação."); return; }
  setBusy(true); setMessage("");
  try {
   const { error } = await supabase.auth.resend({ type: "signup", email: targetEmail, options: { emailRedirectTo: window.location.origin } });
   if (error) throw error;
   setMessage("Se este cadastro ainda estiver aguardando confirmação, um novo e-mail foi solicitado. Confira também o spam.");
  } catch (error) {
   setMessage(error.message || "Não foi possível solicitar um novo e-mail agora. Tente novamente mais tarde.");
  } finally { setBusy(false); }
 };
 const {
  submitAuth, updateProfile, memberAction, saveBadge, deleteBadge,
  grant, revoke, manageMember, revokeMemberAccess,
 } = usePortalActions({
  supabase, profile, authMode, setAuthMode, setShowAuth,
  email, password, username, displayName, avatarFile, discord, tagline, socialLinks, emailUpdatesEnabled,
  editingBadge, badgeFile, badgeName, badgeDesc, badgeRarity, badgeExp,
  grantMember, grantBadge, setBusy, setMessage, setAvatarFile,
  setEditingBadge, setBadgeName, setBadgeDesc, setBadgeRarity, setBadgeExp, setBadgeFile,
  setSelectedMember, loadProfile, loadPublic,
 });
 if(!hasSupabaseConfig)return <ConfigNotice/>;if(loading)return <div className="loading-screen"><div className="spinner"/>Preparando sua jornada...</div>;
 if(session&&!profile)return <main className="auth-wrap"><section className="auth-card pending-card"><Brand/><h1>Não foi possível carregar seu perfil</h1><p>{message||"Não encontramos os dados desta conta no portal."}</p><button className="primary-btn" onClick={loadProfile}>Tentar novamente</button><button className="outline-btn" onClick={()=>supabase.auth.signOut()}>Sair da conta</button></section></main>;
 if(session&&profile.status!=="approved")return <main className="auth-wrap"><section className="auth-card pending-card"><Brand/><div className="pending-icon"><Clock3 size={34}/></div><h1>{profile.status==="suspended"?"Acesso ao portal revogado":"Seu cadastro está em análise"}</h1><p>{profile.status==="suspended"?"O acesso desta conta foi revogado pela administração. Se acredita que isso aconteceu por engano, entre em contato com a equipe.":"A administração precisa aprovar sua entrada antes de liberar o acesso."}</p><button className="outline-btn" onClick={()=>supabase.auth.signOut()}>Sair da conta</button></section></main>;
 if(!adminMode)return <PublicPortalLayout
  themeClass={themeClass} profile={profile} session={session} roleNames={roleNames} canEnterAdmin={canEnterAdmin} emailUpdatesEnabled={emailUpdatesEnabled} setEmailUpdatesEnabled={setEmailUpdatesEnabled} onEmailUpdatesPromptSaved={loadProfile}
  view={view} setView={setView} setAdminMode={setAdminMode} setDiscord={setDiscord}
  setTagline={setTagline} setSocialLinks={setSocialLinks} supabase={supabase} setShowAuth={setShowAuth} setAuthMode={setAuthMode}
  showAuth={showAuth} message={message} setMessage={setMessage}
  authModalProps={{authMode,setAuthMode,onClose:()=>setShowAuth(false),onSubmit:submitAuth,onResendConfirmation:resendConfirmation,username,setUsername,displayName,setDisplayName,email,setEmail,password,setPassword,busy,message}}
  selectedBadge={selectedBadge} setSelectedBadge={setSelectedBadge} selectedMember={selectedMember}
  awards={awards} ranks={ranks} manageMember={manageMember} revokeMemberAccess={revokeMemberAccess}
>
  <PublicPortalContent
    view={view} session={session} profile={profile} setShowAuth={setShowAuth}
    setAuthMode={setAuthMode} supabase={supabase} setMessage={setMessage}
    canPublish={canPublish} newsPosts={newsPosts} events={events} members={members}
    awards={awards} badges={badges} setView={setView}
    setSelectedBadge={setSelectedBadge} setSelectedMember={setSelectedMember}
    filtered={filtered} search={search} setSearch={setSearch}
    discord={discord} setDiscord={setDiscord} tagline={tagline} setTagline={setTagline}
    socialLinks={socialLinks} onSocialLinksChange={(key,value)=>setSocialLinks(current=>({...current,[key]:value}))}
    emailUpdatesEnabled={emailUpdatesEnabled} onEmailUpdatesChange={setEmailUpdatesEnabled}
    avatarFile={avatarFile} setAvatarFile={setAvatarFile} busy={busy}
    updateProfile={updateProfile} onFeaturedBadgesSaved={ids=>setProfile(current=>({...current,featured_badge_ids:ids}))}
  />
</PublicPortalLayout>;
 const myAwards=awards.filter(a=>a.member_id===profile.id);
 return <AdminPortalLayout
  themeClass={themeClass} profile={profile} roleNames={roleNames} view={view} setView={setView} setAdminMode={setAdminMode} emailUpdatesEnabled={emailUpdatesEnabled} setEmailUpdatesEnabled={setEmailUpdatesEnabled}
  setDiscord={setDiscord} setTagline={setTagline} setSocialLinks={setSocialLinks} supabase={supabase}
  canApprove={canApprove} canGrant={canGrant} canGrantExp={canGrantExp} canPublish={canPublish}
  canManageEvents={canManageEvents} isAdmin={isAdmin} isFounder={isFounder} isModerator={isModerator}
  message={message} setMessage={setMessage} selectedBadge={selectedBadge} setSelectedBadge={setSelectedBadge}
  selectedMember={selectedMember} setSelectedMember={setSelectedMember} awards={awards} ranks={ranks} manageMember={manageMember}
  revokeMemberAccess={revokeMemberAccess} onExpGranted={async()=>{await loadPublic();await loadProfile()}}
>
  <AdminPortalContent
   view={view} setView={setView} profile={profile} members={members} badges={badges}
   awards={awards} ranks={ranks} newsPosts={newsPosts} events={events}
   filtered={filtered} search={search} setSearch={setSearch}
   selectedBadge={selectedBadge} setSelectedBadge={setSelectedBadge}
   selectedMember={selectedMember} setSelectedMember={setSelectedMember}
   discord={discord} setDiscord={setDiscord} tagline={tagline} setTagline={setTagline}
   socialLinks={socialLinks} onSocialLinksChange={(key,value)=>setSocialLinks(current=>({...current,[key]:value}))}
   emailUpdatesEnabled={emailUpdatesEnabled} onEmailUpdatesChange={setEmailUpdatesEnabled}
   avatarFile={avatarFile} setAvatarFile={setAvatarFile} busy={busy}
   updateProfile={updateProfile} myAwards={myAwards} pending={pending}
   canApprove={canApprove} memberAction={memberAction} isAdmin={isAdmin}
   editingBadge={editingBadge} badgeName={badgeName} badgeDesc={badgeDesc}
   badgeRarity={badgeRarity} badgeExp={badgeExp} badgeFile={badgeFile}
   saveBadge={saveBadge} setBadgeName={setBadgeName} setBadgeDesc={setBadgeDesc}
   setBadgeRarity={setBadgeRarity} setBadgeExp={setBadgeExp} setBadgeFile={setBadgeFile}
   setEditingBadge={setEditingBadge} deleteBadge={deleteBadge}
   canGrant={canGrant} canPublish={canPublish} grantMember={grantMember}
   grantBadge={grantBadge} setGrantMember={setGrantMember} setGrantBadge={setGrantBadge}
   grant={grant} revoke={revoke} supabase={supabase} loadPublic={loadPublic}
   setMessage={setMessage} canManageEvents={canManageEvents} isFounder={isFounder}
   themeSettings={themeSettings} onThemeSaved={setThemeSettings} onFeaturedBadgesSaved={ids=>setProfile(current=>({...current,featured_badge_ids:ids}))}
  />
</AdminPortalLayout>;
}
