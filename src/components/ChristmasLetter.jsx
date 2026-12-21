import React, { useEffect, useState } from "react";
import { X, MailOpen } from "lucide-react";

const STORAGE_KEY = "hdt-holiday-letter-2026-seen";
const START = new Date("2026-12-21T00:00:00-03:00").getTime();
const END = new Date("2027-01-02T00:00:00-03:00").getTime();

export default function ChristmasLetter() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const now = Date.now();
    if (now < START || now >= END) return;
    try {
      if (window.localStorage.getItem(STORAGE_KEY) !== "yes") setOpen(true);
    } catch {
      setOpen(true);
    }
  }, []);

  const close = () => {
    try { window.localStorage.setItem(STORAGE_KEY, "yes"); } catch {}
    setOpen(false);
  };

  if (!open) return null;

  return (
    <div className="holiday-letter-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
      <section className="holiday-letter" role="dialog" aria-modal="true" aria-labelledby="holiday-letter-title">
        <button className="holiday-letter-close" onClick={close} aria-label="Fechar carta"><X size={19}/></button>
        <div className="holiday-letter-seal"><MailOpen size={25}/></div>
        <span className="holiday-letter-kicker">UMA MENSAGEM DA NOSSA COMUNIDADE</span>
        <h2 id="holiday-letter-title">Uma carta para você, Herói!</h2>
        <div className="holiday-letter-rule"><span>✦</span></div>
        <p>Olá, Herói!</p>
        <p>O Heróis do Tempo nasceu com um propósito muito especial: reunir pessoas que compartilham a paixão por jogos e por boas histórias. Mas, desde o começo, nosso sonho sempre foi além dos jogos.</p>
        <p>Queremos construir um lugar onde possamos criar amizades, compartilhar experiências, relembrar momentos marcantes e, acima de tudo, encontrar um ambiente acolhedor, respeitoso e seguro. Um verdadeiro lar para todos nós.</p>
        <p>Cada pessoa que chega por aqui representa uma nova história para nossa comunidade. E é por isso que queremos agradecer por fazer parte dessa jornada.</p>
        <p>Desejamos a você um Natal cheio de alegria, paz e bons momentos ao lado de quem ama. Que 2027 traga novas aventuras, muitas conquistas e ainda mais motivos para estarmos juntos.</p>
        <p className="holiday-letter-highlight">2027 será um ano incrível para os Heróis do Tempo!</p>
        <p>Boas festas e um forte abraço,</p>
        <p className="holiday-letter-signature">Equipe Heróis do Tempo <span>💚</span></p>
        <button className="holiday-letter-button" onClick={close}>Continuar minha jornada</button>
      </section>
    </div>
  );
}
