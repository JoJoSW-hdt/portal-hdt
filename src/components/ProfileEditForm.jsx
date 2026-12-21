import React from "react";
import { UserRound } from "lucide-react";

export default function ProfileEditForm({
  profile,
  discord,
  tagline,
  socialLinks = {},
  onSocialLinksChange,
  emailUpdatesEnabled = true,
  onEmailUpdatesChange,
  avatarFile,
  busy,
  onDiscordChange,
  onTaglineChange,
  onAvatarChange,
  onSubmit,
}) {
  return (
    <form className="profile-form" onSubmit={onSubmit}>
      <div className="avatar-edit">
        {profile.avatar_url ? <img src={profile.avatar_url} /> : <UserRound size={34} />}
        <label className="file-label">
          {avatarFile ? avatarFile.name : "Escolher foto"}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => onAvatarChange(e.target.files?.[0] || null)}
          />
        </label>
      </div>
      <label>
        Nick do Discord
        <input
          maxLength="40"
          value={discord}
          onChange={(e) => onDiscordChange(e.target.value)}
          placeholder="ex: aventureiro"
        />
      </label>
      <label>
        Frase de efeito
        <textarea
          rows="3"
          maxLength="120"
          value={tagline}
          onChange={(e) => onTaglineChange(e.target.value)}
          placeholder="Uma frase que representa sua jornada..."
        />
      </label>
      <fieldset className="profile-email-updates">
        <legend>Comunicados do portal</legend>
        <label className="profile-email-toggle"><input type="checkbox" checked={emailUpdatesEnabled} onChange={e=>onEmailUpdatesChange?.(e.target.checked)}/> <span><strong>Receber novidades por e-mail</strong><small>Comunicados importantes, eventos, atualizações e novidades da comunidade. Você pode cancelar quando quiser.</small></span></label>
      </fieldset>
      <fieldset className="profile-social-fields">
        <legend>Minhas redes sociais</legend>
        <p>Preencha apenas as redes que deseja mostrar. Os ícones aparecerão no seu perfil e serão clicáveis.</p>
        <label>YouTube<input type="url" maxLength="300" value={socialLinks.youtube||""} onChange={e=>onSocialLinksChange?.("youtube",e.target.value)} placeholder="https://youtube.com/@seucanal"/></label>
        <label>Instagram<input type="url" maxLength="300" value={socialLinks.instagram||""} onChange={e=>onSocialLinksChange?.("instagram",e.target.value)} placeholder="https://instagram.com/seuperfil"/></label>
        <label>Twitch<input type="url" maxLength="300" value={socialLinks.twitch||""} onChange={e=>onSocialLinksChange?.("twitch",e.target.value)} placeholder="https://twitch.tv/seucanal"/></label>
        <label>Facebook<input type="url" maxLength="300" value={socialLinks.facebook||""} onChange={e=>onSocialLinksChange?.("facebook",e.target.value)} placeholder="https://facebook.com/seuperfil"/></label>
        <label>X<input type="url" maxLength="300" value={socialLinks.x||""} onChange={e=>onSocialLinksChange?.("x",e.target.value)} placeholder="https://x.com/seuperfil"/></label>
        <label>Site pessoal<input type="url" maxLength="300" value={socialLinks.website||""} onChange={e=>onSocialLinksChange?.("website",e.target.value)} placeholder="https://seusite.com"/></label>
      </fieldset>
      <button className="primary-btn" disabled={busy}>Salvar perfil</button>
    </form>
  );
}
