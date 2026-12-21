import React from "react";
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
      {view === "game" && session && profile?.status === "approved" && <BeatEmUpGame profile={profile} onExit={() => setView("home")}/>}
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
