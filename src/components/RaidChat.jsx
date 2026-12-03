import React, { useCallback, useEffect, useRef, useState } from "react";
import { MessageCircle, Send, ShieldCheck } from "lucide-react";
import "./raidChat.css";

function formatMessageDate(value) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export default function RaidChat({ supabase, profile }) {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef(null);

  const refresh = useCallback(async () => {
    if (!supabase || !profile?.id) return;
    const { data, error: queryError } = await supabase
      .from("raid_chat_messages")
      .select("id, sender_id, content, created_at")
      .order("created_at", { ascending: true })
      .limit(100);

    if (queryError) {
      setError("Não foi possível carregar o chat da Raid.");
      setLoading(false);
      return;
    }

    const rows = data || [];
    const senderIds = [...new Set(rows.map((message) => message.sender_id))];
    let profilesById = {};
    if (senderIds.length) {
      const { data: senders } = await supabase
        .from("profiles")
        .select("id, display_name, username, avatar_url")
        .in("id", senderIds);
      profilesById = Object.fromEntries((senders || []).map((sender) => [sender.id, sender]));
    }

    setMessages(rows.map((message) => ({
      ...message,
      sender: profilesById[message.sender_id] || { display_name: "Aventureiro", username: "" },
    })));
    setError("");
    setLoading(false);
  }, [supabase, profile?.id]);

  useEffect(() => {
    refresh();
    const interval = window.setInterval(refresh, 5000);
    return () => window.clearInterval(interval);
  }, [refresh]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  const sendMessage = async (event) => {
    event?.preventDefault();
    const content = draft.trim();
    if (!content || sending || content.length > 1000) return;

    setSending(true);
    setError("");
    const { error: insertError } = await supabase
      .from("raid_chat_messages")
      .insert({ sender_id: profile.id, content });

    if (insertError) {
      setError(insertError.message?.includes("row-level security")
        ? "Seu acesso ao chat não está mais liberado. Confira sua inscrição na Raid."
        : "Não foi possível enviar sua mensagem. Tente novamente.");
    } else {
      setDraft("");
      await refresh();
    }
    setSending(false);
  };

  return (
    <section className="raid-chat" aria-label="Chat privado da Raid">
      <header className="raid-chat-header">
        <div className="raid-chat-title">
          <span className="raid-chat-icon"><MessageCircle size={18}/></span>
          <div>
            <h2>Acampamento da Expedição</h2>
            <p>Converse com os heróis que vão participar da Raid</p>
          </div>
        </div>
        <span className="raid-chat-private"><ShieldCheck size={13}/> PRIVADO</span>
      </header>

      <div className="raid-chat-messages" aria-live="polite">
        {loading ? (
          <div className="raid-chat-empty">Preparando o acampamento...</div>
        ) : messages.length === 0 ? (
          <div className="raid-chat-empty">
            <MessageCircle size={25}/>
            <strong>O acampamento está silencioso</strong>
            <span>Seja o primeiro a mandar uma mensagem para a expedição!</span>
          </div>
        ) : messages.map((message) => {
          const own = message.sender_id === profile.id;
          const senderName = message.sender.display_name || message.sender.username || "Aventureiro";
          return (
            <article className={own ? "raid-chat-message is-own" : "raid-chat-message"} key={message.id}>
              <div className="raid-chat-avatar">
                {message.sender.avatar_url
                  ? <img src={message.sender.avatar_url} alt=""/>
                  : <span>{senderName.slice(0, 1).toUpperCase()}</span>}
              </div>
              <div className="raid-chat-bubble-wrap">
                <div className="raid-chat-message-meta">
                  <strong>{own ? "Você" : senderName}</strong>
                  <time dateTime={message.created_at}>{formatMessageDate(message.created_at)}</time>
                </div>
                <p className="raid-chat-bubble">{message.content}</p>
              </div>
            </article>
          );
        })}
        <div ref={endRef}/>
      </div>

      <form className="raid-chat-compose" onSubmit={sendMessage}>
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value.slice(0, 1000))}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              sendMessage();
            }
          }}
          placeholder="Escreva uma mensagem para a expedição..."
          rows={2}
          maxLength={1000}
          aria-label="Mensagem para o chat da Raid"
        />
        <button type="submit" disabled={!draft.trim() || sending}>
          <Send size={16}/><span>{sending ? "Enviando..." : "Enviar"}</span>
        </button>
      </form>
      <div className="raid-chat-footer">
        <span>Até 1.000 caracteres · Enter para enviar · Shift + Enter para pular linha</span>
        <span>{draft.length}/1000</span>
      </div>
      {error && <p className="raid-chat-error" role="alert">{error}</p>}
    </section>
  );
}
