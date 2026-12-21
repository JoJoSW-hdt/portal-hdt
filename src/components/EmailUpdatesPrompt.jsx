import React, { useState } from "react";
import { Mail } from "lucide-react";

export default function EmailUpdatesPrompt({ supabase, onSaved, onMessage }) {
  const [busy, setBusy] = useState(false);
  async function choose(enabled) {
    setBusy(true);
    try {
      const { error } = await supabase.rpc("set_my_email_updates_preference", { p_enabled: enabled });
      if (error) throw error;
      await onSaved?.();
      onMessage?.(enabled ? "Preferência salva: você receberá novidades do Heróis do Tempo por e-mail." : "Tudo certo! Você não receberá novidades por e-mail. Essa escolha pode ser alterada no Meu perfil.");
    } catch (error) {
      onMessage?.(error.message || "Não foi possível salvar sua preferência. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }
  return <div className="email-updates-backdrop" role="dialog" aria-modal="true" aria-labelledby="email-updates-title">
    <section className="email-updates-dialog">
      <Mail size={30}/>
      <h2 id="email-updates-title">Uma mensagem da comunidade 💚</h2>
      <p>Quer receber por e-mail as novidades do Heróis do Tempo, comunicados importantes, eventos e atualizações do portal?</p>
      <p>A escolha é sua. Você pode alterar essa preferência depois, em <strong>Meu perfil</strong>, e cancelar quando quiser.</p>
      <div className="email-updates-actions">
        <button className="primary-btn" disabled={busy} onClick={()=>choose(true)}>{busy?"Salvando...":"Quero receber novidades por e-mail"}</button>
        <button className="email-updates-secondary" disabled={busy} onClick={()=>choose(false)}>Não quero receber</button>
      </div>
    </section>
  </div>;
}
