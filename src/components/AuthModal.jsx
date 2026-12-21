import React from "react";
import { AlertTriangle, X } from "lucide-react";
import { Brand } from "./PortalShared";

export default function AuthModal({ authMode, setAuthMode, onClose, onSubmit, username, setUsername, displayName, setDisplayName, email, setEmail, password, setPassword, busy, message, onResendConfirmation }) {
  const signingUp = authMode === "signup";
  return <div className="modal-backdrop" onClick={onClose}>
    <form className="auth-modal" onSubmit={onSubmit} onClick={e=>e.stopPropagation()}>
      <button type="button" className="modal-close" onClick={onClose} aria-label="Fechar"><X/></button>
      <Brand/>
      <h2>{signingUp?"Crie sua conta":"Entre na sua jornada"}</h2>
      {signingUp&&<div className="signup-approval-notice" role="note">
        <div className="signup-approval-heading"><AlertTriangle size={19}/><strong>ATENÇÃO: CADASTRO SUJEITO À APROVAÇÃO</strong></div>
        <p>Enviar o cadastro <strong>não libera o acesso imediatamente</strong>. A equipe do Heróis do Tempo precisa analisar e aprovar sua entrada no portal.</p>
        <p>Depois de se cadastrar, fique de olho no e-mail informado: é por ele que você acompanha as mensagens sobre a aprovação. <strong>Confira também a caixa de spam ou lixo eletrônico</strong>, pois nossos e-mails podem parar lá.</p>
        <p className="signup-approval-last">A aprovação pode levar até 24 horas. Não deixe de verificar sua caixa de entrada e o spam.</p>
        <p>Na sua primeira entrada no portal, você poderá escolher se deseja receber novidades e comunicados da comunidade por e-mail.</p>
      </div>}
      {signingUp&&<>
        <label>Nick do portal<input required minLength="3" maxLength="24" value={username} onChange={e=>setUsername(e.target.value)} placeholder="Seu apelido"/></label>
        <label>Nome de exibição<input required minLength="1" maxLength="60" value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="Como quer aparecer"/></label>
      </>}
      <label>E-mail<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email"/></label>
      <label>Senha<input type="password" minLength="8" required value={password} onChange={e=>setPassword(e.target.value)} autoComplete={signingUp?"new-password":"current-password"}/></label>
      <button className="primary-btn" disabled={busy}>{busy?"Aguarde...":signingUp?"Enviar cadastro":"Entrar"}</button>
      {!signingUp&&<button type="button" className="text-btn" onClick={onResendConfirmation} disabled={busy}>Reenviar e-mail de confirmação</button>}
      <button type="button" className="text-btn" onClick={()=>setAuthMode(signingUp?"login":"signup")}>{signingUp?"Já tem conta? Entrar":"Ainda não tem conta? Cadastre-se"}</button>
      {message&&<p className="notice" role="status">{message}</p>}
    </form>
  </div>;
}
