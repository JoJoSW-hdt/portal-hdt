import React, { useState } from "react";
import CommunityPosts from "../CommunityPosts";
import PublicMemberDirectory from "./PublicMemberDirectory";
import PublicNewsPage from "./PublicNewsPage";
import PublicEventsPage from "./PublicEventsPage";
import PublicHomeHero from "./PublicHomeHero";
import PublicHomeSections from "./PublicHomeSections";
import DailyBattlePass from "./DailyBattlePass";
import ProfileEditForm from "./ProfileEditForm";
import MyBadges from "./MyBadges";
import BeatEmUpGame from "./BeatEmUpGame";
import MusouGame from "./MusouGame";

function WarOfTimeHub({ profile, supabase, onExit }) {
  const [game, setGame] = useState(null);
  if (game === "beat") return <BeatEmUpGame profile={profile} supabase={supabase} onExit={() => setGame(null)} />;
  if (game === "musou") return <MusouGame profile={profile} supabase={supabase} onExit={() => setGame(null)} />;
  return <section className="wot-hub">
    <div className="wot-hub-head">
      <button className="outline-btn" onClick={onExit}>← Voltar ao portal</button>
      <span className="eyebrow">HERÓIS DO TEMPO APRESENTA</span>
      <h1>WAR OF TIME</h1>
      <p>Duas jornadas. Dois estilos de batalha. Escolha como deseja escrever sua história.</p>
    </div>
    <div className="wot-game-options">
      <button className="wot-game-card wot-beat-card" onClick={() => setGame("beat")}>
        <div className="wot-card-art wot-beat-art"><span>拳</span><i>ARCADE ACTION</i></div>
        <div className="wot-card-copy"><span className="eyebrow">AÇÃO LATERAL</span><h2>Beat ’em Up</h2><p>Entre na pancadaria com Noah e enfrente seus adversários em combates de rua.</p><strong>JOGAR BEAT ’EM UP ↗</strong></div>
      </button>
      <button className="wot-game-card wot-musou-card" onClick={() => setGame("musou")}>
        <div className="wot-card-art wot-musou-art"><span>⚔</span><i>THE GREAT FRONTIER</i></div>
        <div className="wot-card-copy"><span className="eyebrow">RPG · MUSOU · IDLE</span><h2>Musou RPG</h2><p>Explore um mundo imenso, enfrente exércitos, conquiste bases e descubra dungeons.</p><strong>EXPLORAR O MUNDO ↗</strong></div>
      </button>
    </div>
  </section>;
}

export default function PublicPortalContent({
  view, session, profile, setShowAuth, setAuthMode, supabase, setMessage,
  canPublish, newsPosts, events, members, awards, badges, setView,
  setSelectedBadge, setSelectedMember, filtered, search, setSearch,
  discord, setDiscord, tagline, setTagline, socialLinks, onSocialLinksChange, emailUpdatesEnabled, onEmailUpdatesChange, avatarFile, setAvatarFile,
  busy, updateProfile, onFeaturedBadgesSaved,
}) {
  return (
    <>
      {view === "home" && <>
        <PublicHomeHero onJoin={!session ? () => { setShowAuth(true); setAuthMode("signup"); } : null}/>
        <DailyBattlePass supabase={supabase} profile={session ? profile : null} setShowAuth={setShowAuth} setAuthMode={setAuthMode} onMessage={setMessage}/>
        <CommunityPosts supabase={supabase} profile={session ? profile : null} canModerate={canPublish} onMessage={setMessage} previewLimit={3}/>
        <PublicHomeSections newsPosts={newsPosts} events={events} members={members} awards={awards} badges={badges} onNews={() => setView("news")} onEvents={() => setView("events")} onMembers={() => setView("members")} onBadge={setSelectedBadge} onProfile={setSelectedMember}/>
      </>}
      {view === "game" && <WarOfTimeHub profile={session ? profile : null} supabase={supabase} onExit={() => setView("home")}/>}
      {view === "community" && <CommunityPosts supabase={supabase} profile={session ? profile : null} canModerate={canPublish} onMessage={setMessage}/>}
      {view === "news" && <PublicNewsPage newsPosts={newsPosts}/>}
      {view === "events" && <PublicEventsPage events={events}/>}
      {view === "members" && <PublicMemberDirectory members={filtered.filter(member => member.status === "approved")} awards={awards} search={search} onSearchChange={setSearch} onBadge={setSelectedBadge} onProfile={setSelectedMember}/>}
      {view === "myprofile" && session && profile && <section className="public-profile-view">
        <div className="public-section-head"><div><span className="eyebrow">SUA JORNADA</span><h2>Meu perfil</h2><p>Suas informações, patente e conquistas no portal.</p></div></div>
        <div className="panel profile-panel"><div className="profile-private-exp"><span>Sua experiência</span><strong>{Number(profile.exp_total||0).toLocaleString("pt-BR")} EXP</strong></div><div className="panel-heading"><div><h3>Personalizar meu perfil</h3><p>Somente você pode alterar estas informações.</p></div></div><ProfileEditForm profile={profile} discord={discord} tagline={tagline} socialLinks={socialLinks} onSocialLinksChange={onSocialLinksChange} emailUpdatesEnabled={emailUpdatesEnabled} onEmailUpdatesChange={onEmailUpdatesChange} avatarFile={avatarFile} busy={busy} onDiscordChange={setDiscord} onTaglineChange={setTagline} onAvatarChange={setAvatarFile} onSubmit={updateProfile}/></div>
        <MyBadges awards={awards.filter(award => award.member_id === profile.id)} profile={profile} supabase={supabase} onSaved={onFeaturedBadgesSaved} onBadge={setSelectedBadge}/>
      </section>}
    </>
  );
}
