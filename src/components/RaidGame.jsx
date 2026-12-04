import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Shield, WandSparkles, Crosshair, HeartPulse, Swords, Flame, Snowflake,
  Zap, Mountain, Sparkles, Droplet, Users, Clock3, Skull, ShieldCheck,
  CheckCircle2, LoaderCircle
} from "lucide-react";
import "./raidGame.css";

const CLASSES = {
  knight: {
    name: "Cavaleiro", role: "Linha de frente",
    icon: Shield, hp: 1600, actions: 2,
    description: "Tem bastante HP e pode proteger os aliados: há 30% de chance de interceptar um golpe destinado a outro herói, recebendo metade do dano no lugar dele. Também pode assumir postura defensiva para amortecer o próximo golpe especial diário.",
    stats: "1.600 HP · 30% de chance de interceptar aliados · 2 ações/dia",
    actionsText: "Ataque físico (115), Golpe Poderoso (175) e postura Defensiva, que reduz o próximo golpe recebido."
  },
  wizard: {
    name: "Bruxo", role: "Dano elemental",
    icon: WandSparkles, hp: 760, actions: 4,
    description: "Especialista em dano elemental. Pode canalizar magias de 1 a 8 cargas, inclusive mantendo o progresso entre dias. Liberar a magia não gasta ação extra. O chefe pode contra-atacar imediatamente no máximo 2 vezes por dia contra o Bruxo.",
    stats: "760 HP · 4 ações/dia · Liberação grátis · Máx. 2 contra-ataques imediatos recebidos/dia",
    actionsText: "Gelo, Raio, Fogo e Terra: 1 carga = 1,2x; 2 = 1,4x; 3 = 1,6x; 4 = 1,8x; 5 = 2x; 6 = 2,2x; 7 = 2,4x; 8 = 2,6x. Cada carga consome 1 ação; liberar a magia é grátis."
  },
  hunter: {
    name: "Caçador", role: "Ataque e esquiva",
    icon: Crosshair, hp: 1050, actions: 3,
    description: "Passivas de esquiva e percepção: tem 30% de chance de evitar completamente cada contra-ataque imediato e o golpe especial diário. Além disso, cada ataque básico tem 20% de chance de descobrir o ponto fraco físico do chefe. Quando descoberto, todos os ataques básicos de todas as classes causam 3x de dano até o fim do dia.",
    stats: "1.050 HP · 30% de esquiva total · 20% de chance de descobrir fraqueza física por ataque básico · 3 ações/dia",
    actionsText: "Ataque físico (80) e Tiro Preciso (130). A descoberta da fraqueza é acionada somente por ataques básicos; quando ativa, triplica o dano dos ataques básicos de toda a equipe até o fim do dia."
  },
  cleric: {
    name: "Clérigo", role: "Suporte do grupo",
    icon: HeartPulse, hp: 1150, actions: 3,
    description: "Suporte da equipe: cura todos os heróis vivos, fortalece o dano do grupo, reduz o dano recebido pela equipe e pode ressuscitar aliados derrotados.",
    stats: "1.150 HP · Suporte e dano de Luz · 3 ações/dia",
    actionsText: "Ataque básico (60); Luz Sagrada (2 ações); Cura em Grupo (2); Bênção +25% dano (1); Proteção Divina +25% defesa (1); Ressurreição (3)."
  }
};

const ELEMENTS = [
  { key: "ice", label: "Gelo", icon: Snowflake },
  { key: "lightning", label: "Raio", icon: Zap },
  { key: "fire", label: "Fogo", icon: Flame },
  { key: "earth", label: "Terra", icon: Mountain }
];

const WEAKNESS_NAMES = {
  ice: "Gelo", lightning: "Raio", fire: "Fogo", light: "Luz", earth: "Terra"
};

function percent(value, max) {
  return max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
}

function HPBar({ value, max, tone = "hero" }) {
  return (
    <div className={`raid-game-hp-track is-${tone}`} role="progressbar"
      aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <span style={{ width: `${percent(value, max)}%` }}/>
    </div>
  );
}

function ClassCard({ classKey, selected, onChoose, disabled }) {
  const item = CLASSES[classKey];
  const Icon = item.icon;
  return (
    <button type="button" className={selected ? "raid-class-card is-selected" : "raid-class-card"}
      onClick={() => onChoose(classKey)} disabled={disabled}>
      <span className="raid-class-icon"><Icon size={25}/></span>
      <span className="raid-class-heading">
        <strong>{item.name}</strong><small>{item.role}</small>
      </span>
      <span className="raid-class-description">{item.description}</span>
      <span className="raid-class-stats">{item.stats}</span>
      <span className="raid-class-actions">{item.actionsText}</span>
      <span className="raid-class-select">{selected ? "SELECIONADA" : "ESCOLHER CLASSE"}</span>
    </button>
  );
}

export default function RaidGame({ supabase }) {
  const [game, setGame] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [element, setElement] = useState("ice");
  const [chargeCount, setChargeCount] = useState("");
  const [pendingWizardAction, setPendingWizardAction] = useState(null);
  const [target, setTarget] = useState("rathalos");

  const refresh = useCallback(async () => {
    if (!supabase) return;
    const { data, error: rpcError } = await supabase.rpc("raid_game_state");
    if (rpcError) {
      setError(rpcError.message || "Não foi possível carregar a expedição.");
    } else {
      setGame(data);
      setError("");
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    refresh();
    const interval = window.setInterval(refresh, 12000);
    const channel = supabase?.channel("raid-game-live")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "raid_battle_events" }, refresh)
      .subscribe();
    return () => {
      window.clearInterval(interval);
      if (channel) supabase.removeChannel(channel);
    };
  }, [refresh, supabase]);

  const run = async (action, options = {}) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    const { data, error: rpcError } = await supabase.rpc("raid_perform_action", {
      p_action: action,
      p_element: options.element ?? null,
      p_charge_count: options.chargeCount ?? null,
      p_target: options.target ?? target
    });
    if (rpcError) {
      setError(rpcError.message || "Não foi possível realizar essa ação.");
    } else {
      setNotice(data?.message || "Ação registrada na expedição.");
      if (action === "cast") setChargeCount("");
      await refresh();
    }
    setBusy(false);
  };

  const chooseClass = async (classKey) => {
    if (busy) return;
    setBusy(true);
    setError("");
    const { data, error: rpcError } = await supabase.rpc("raid_choose_class", { p_class: classKey });
    if (rpcError) setError(rpcError.message || "Não foi possível escolher sua classe.");
    else {
      setNotice(data?.message || "Classe escolhida!");
      await refresh();
    }
    setBusy(false);
  };

  const player = game?.player;
  const boss = game?.boss;
  const selectedClass = player ? CLASSES[player.class_key] : null;
  const ClassIcon = selectedClass?.icon || Shield;
  const remaining = player?.actions_remaining ?? 0;
  const exhausted = remaining <= 0;
  const alive = player && !player.defeated;
  const wizardCharging = player?.class_key === "wizard" && !!player.wizard_charge_element;
  const wizardReady = wizardCharging && player.wizard_charge_progress >= player.wizard_charge_target;
  const bossProgress = useMemo(() => game?.roster || [], [game?.roster]);
  const partyCount = Object.values(game?.party || {}).reduce((sum, count) => sum + Number(count || 0), 0);

  useEffect(() => {
    if (!game?.rathian) setTarget("rathalos");
  }, [!!game?.rathian, game?.boss?.index]);

  if (loading) {
    return <section className="raid-game"><div className="raid-game-loading"><LoaderCircle className="raid-spin" size={24}/> Carregando o campo de batalha...</div></section>;
  }

  if (!game) {
    return <section className="raid-game"><div className="raid-game-error">{error || "Não foi possível abrir a Raid."}</div></section>;
  }

  return (
    <section className="raid-game" aria-label="Jogo da Raid de Natal">
      <div className="raid-game-topline">
        <div>
          <span className="raid-game-eyebrow"><Swords size={13}/> SISTEMA DE COMBATE · RAID DE NATAL</span>
          <h2>Campo de Batalha</h2>
        </div>
        <span className={game.status === "active" ? "raid-game-status is-active" : "raid-game-status"}>
          {game.status === "active" ? "EXPEDIÇÃO ATIVA" : game.status === "victory" ? "VITÓRIA DA EXPEDIÇÃO" : "PRAZO ENCERRADO"}
        </span>
      </div>

      {game.status === "victory" ? (
        <div className="raid-game-victory">
          <Sparkles size={36}/>
          <h3>Os Heróis do Tempo venceram!</h3>
          <p>Todos os guardiões foram derrotados. A expedição concluiu a Raid de Natal.</p>
        </div>
      ) : game.status === "expired" ? (
        <div className="raid-game-expired">
          <Skull size={32}/>
          <h3>A expedição chegou ao fim</h3>
          <p>O prazo de 31 de dezembro terminou antes da derrota de todos os guardiões.</p>
        </div>
      ) : (
        <>
          {game.resting ? (
            <div className="raid-boss-rest">
              <Clock3 size={30}/>
              <h3>Dia de descanso da expedição</h3>
              <p>Todos recuperaram 100% do HP. O próximo guardião aparecerá amanhã. Aproveitem para descansar: hoje não há combate.</p>
            </div>
          ) : game.rathian && game.boss ? (
            <div className="raid-boss-target-grid" aria-label="Escolha o alvo do próximo ataque">
              <button type="button" className={target === "rathalos" ? "raid-boss-target is-selected" : "raid-boss-target"}
                onClick={() => setTarget("rathalos")} aria-pressed={target === "rathalos"}>
                <div className="raid-target-art">
                  <img src={game.boss.art_url} alt={game.boss.name} onError={event => { event.currentTarget.style.display = "none"; }}/>
                  <span className="raid-target-art-fallback">RATHALOS</span>
                </div>
                <div className="raid-target-info">
                  <span className="raid-target-selection">{target === "rathalos" ? "ALVO SELECIONADO" : "CLIQUE NA IMAGEM PARA SELECIONAR"}</span>
                  <h3>{game.boss.name}</h3>
                  <p>Se derrotarem o Rathalos primeiro, a Rathian será ignorada e a fase termina.</p>
                  <div className="raid-target-hp"><strong>HP</strong><span>{Number(game.boss.hp || 0).toLocaleString("pt-BR")} / {Number(game.boss.max_hp || 0).toLocaleString("pt-BR")}</span></div>
                  <HPBar value={game.boss.hp || 0} max={game.boss.max_hp || 1} tone="boss"/>
                </div>
              </button>
              <button type="button" className={target === "rathian" ? "raid-boss-target is-selected" : "raid-boss-target"}
                onClick={() => setTarget("rathian")} aria-pressed={target === "rathian"}>
                <div className="raid-target-art">
                  <img src={game.rathian.art_url} alt="Rathian" onError={event => { event.currentTarget.style.display = "none"; }}/>
                  <span className="raid-target-art-fallback">RATHIAN</span>
                </div>
                <div className="raid-target-info">
                  <span className="raid-target-selection">{target === "rathian" ? "ALVO SELECIONADO" : "CLIQUE NA IMAGEM PARA SELECIONAR"}</span>
                  <h3>Rathian</h3>
                  <p className="raid-target-weakness">Fraqueza elemental: <strong>Fogo</strong></p>
                  <p>Derrotá-la concede 150 EXP a todos que causaram dano, mas fortalece o Rathalos em 1,5x.</p>
                  <div className="raid-target-hp"><strong>HP</strong><span>{Number(game.rathian.hp || 0).toLocaleString("pt-BR")} / {Number(game.rathian.max_hp || 0).toLocaleString("pt-BR")}</span></div>
                  <HPBar value={game.rathian.hp || 0} max={game.rathian.max_hp || 1} tone="boss"/>
                </div>
              </button>
            </div>
          ) : game.boss ? (
          <div className="raid-boss-card">
            <div className={boss?.art_url ? "raid-boss-art has-boss-image" : "raid-boss-art"} aria-label={boss?.art_url ? `Arte oficial de ${boss.name}` : undefined}>
              {boss?.art_url ? (
                <img src={boss.art_url} alt={boss.name || "Chefe da Raid"} />
              ) : (
                <div className="raid-boss-art-rune"><Swords size={46}/></div>
              )}
            </div>
            <div className="raid-boss-info">
              <div className="raid-boss-kicker">CHEFE ATUAL</div>
              <h3>{boss?.name || "Guardião"}</h3>
              <div className="raid-boss-weakness">
                <span>FRAQUEZA</span>
                {(boss?.weaknesses || []).map((weakness) => (
                  <strong key={weakness}>{WEAKNESS_NAMES[weakness] || weakness}</strong>
                ))}
                {boss?.weaknesses?.includes("light") && <small>Luz causa 3,2x de dano</small>}
                {boss?.weaknesses?.some(value => value !== "light") && boss?.index !== 4 && <small>Elemento correto causa 2x de dano</small>}
                {boss?.index === 3 && <small>Apenas Luz Sagrada do Clérigo quebra a Defesa de Ganon.</small>}
                {boss?.index === 4 && <small>Terra recebe bônus variável de {Number(boss.weakness_multiplier || 1).toFixed(1).replace(".", ",")}x neste turno · Turno {boss.turn_count || 0}</small>}
              </div>
              <div className="raid-boss-hp-label">
                <strong>VIDA DO GUARDIÃO</strong>
                <span>{Number(boss?.hp || 0).toLocaleString("pt-BR")} / {Number(boss?.max_hp || 0).toLocaleString("pt-BR")} HP</span>
              </div>
              <HPBar value={boss?.hp || 0} max={boss?.max_hp || 1} tone="boss"/>
              {boss?.index === 3 && (
                <div className="raid-boss-shield">
                  <div className="raid-boss-hp-label"><strong>DEFESA DE GANON</strong><span>{Number(boss.shield_hp || 0).toLocaleString("pt-BR")} / {Number(boss.shield_max_hp || 1500).toLocaleString("pt-BR")} HP</span></div>
                  <HPBar value={boss.shield_hp || 0} max={boss.shield_max_hp || 1500} tone="boss"/>
                  <small>{boss.shield_hp > 0 ? "Enquanto a Defesa existir, nenhum outro ataque reduz o HP de Ganon." : "Defesa destruída! Todos podem atacar Ganon normalmente."}</small>
                </div>
              )}
              {boss?.index === 4 && (
                <div className="raid-boss-shield">
                  {Number(boss.shield_hp || 0) > 0 ? (
                    <>
                      <div className="raid-boss-hp-label"><strong>ESCUDO DE ABYSS</strong><span>{Number(boss.shield_hp || 0).toLocaleString("pt-BR")} / {Number(boss.shield_max_hp || 0).toLocaleString("pt-BR")} HP</span></div>
                      <HPBar value={boss.shield_hp || 0} max={boss.shield_max_hp || 1} tone="boss"/>
                    </>
                  ) : (
                    <div className="raid-boss-cycle"><ShieldCheck size={13}/> Sem escudo ativo. Abyss recebe um novo escudo de 500 HP a cada 4 turnos.</div>
                  )}
                </div>
              )}
              <div className="raid-boss-cycle"><Clock3 size={13}/> {boss?.index === 2
                ? "Ataque especial em área: Sephiroth atinge todos os heróis vivos no início de cada turno."
                : boss?.index === 4
                  ? "Ataque especial em área, rouba 1 ação de um herói aleatório para o turno seguinte e recebe +500 de escudo a cada 4 turnos. Apenas ataques físicos quebram o escudo."
                  : "O chefe reage a cada golpe que recebe. No início de cada novo dia, escolhe um herói aleatório para receber um golpe especial."}</div>
            </div>
          </div>
          ) : null}
          {game.rathian_defeated && game.boss?.index === 1 && (
            <div className="raid-rathian-buff-notice">
              <Flame size={17}/> Rathian derrotada! Os heróis que causaram dano receberam 150 EXP e o Rathalos agora causa 1,5x de dano.
            </div>
          )}

        </>
      )}

      {!player && game.status === "active" && (
        <div className="raid-class-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="raid-class-modal-title">
          <div className="raid-class-modal">
            <div className="raid-class-modal-kicker"><Users size={16}/> INSCRIÇÃO CONFIRMADA</div>
            <h3 id="raid-class-modal-title">Escolha sua classe</h3>
            <p>Sua jornada começa agora. A escolha é permanente durante toda a Raid.</p>
            <div className="raid-class-grid">
              {Object.keys(CLASSES).map((key) => (
                <ClassCard key={key} classKey={key} onChoose={chooseClass} disabled={busy}/>
              ))}
            </div>
            {busy && <div className="raid-class-modal-busy"><LoaderCircle className="raid-spin" size={16}/> Confirmando sua classe...</div>}
          </div>
        </div>
      )}

      {player && (
        <div className="raid-game-body">
          <div className="raid-hero-panel">
            <div className="raid-hero-heading">
              <span className="raid-hero-class-icon"><ClassIcon size={24}/></span>
              <div><small>SEU HERÓI</small><h3>{selectedClass.name}</h3></div>
              <span className="raid-hero-actions"><strong>{remaining}</strong><small>ações<br/>restantes</small></span>
            </div>
            <div className="raid-hero-hp-label"><strong>HP</strong><span>{player.hp.toLocaleString("pt-BR")} / {player.max_hp.toLocaleString("pt-BR")}</span></div>
            <HPBar value={player.hp} max={player.max_hp}/>
            <div className="raid-hero-resource-row">
              <span><Droplet size={14}/> {player.potions_remaining}/3 poções</span>
              <span><Clock3 size={14}/> {player.actions_per_day} ações/dia</span>
            </div>
            {player.defeated && <div className="raid-defeated-notice"><Skull size={17}/> Seu herói foi derrotado. Aguarde a Ressurreição de um Clérigo.</div>}
            {game.group_buff_active && <div className="raid-buff-notice"><Sparkles size={15}/> Bênção ativa: +25% de dano para a expedição.</div>}
            {game.group_defense_active && <div className="raid-buff-notice is-defense"><ShieldCheck size={15}/> Proteção ativa: -25% de dano recebido pela expedição.</div>}
            {alive && game.status === "active" && !game.resting && (
              <div className="raid-action-area">
                <div className="raid-game-section-heading"><strong>Suas ações</strong><small>As ações não utilizadas não acumulam para amanhã.</small></div>
                {player.class_key === "knight" && (
                  <div className="raid-action-grid">
                    <button onClick={() => run("attack")} disabled={busy || exhausted}><Swords size={17}/> Ataque físico <small>115 dano</small></button>
                    <button onClick={() => run("heavy")} disabled={busy || exhausted}><Flame size={17}/> Golpe Poderoso <small>175 dano</small></button>
                    <button className="is-defend" onClick={() => run("defend")} disabled={busy || exhausted}><ShieldCheck size={17}/> Defender <small>Reduz próximo golpe</small></button>
                  </div>
                )}
                {player.class_key === "wizard" && (
                  <>
                    <div className="raid-action-grid">
                      <button onClick={() => run("attack")} disabled={busy || exhausted}><Swords size={17}/> Ataque básico <small>35 dano</small></button>
                    </div>
                    {!wizardCharging ? (
                      <div className="raid-wizard-cast">
                        <strong>Canalizar magia elemental</strong>
                        <div className="raid-wizard-controls">
                          <label>Elemento
                            <select value={element} onChange={event => setElement(event.target.value)}>
                              {ELEMENTS.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
                            </select>
                          </label>
                          <div className="raid-charge-picker">
                            <strong>Escolha quantas cargas sua habilidade vai acumular</strong>
                            <div className="raid-charge-options" role="group" aria-label="Quantidade de cargas da habilidade">
                              {Array.from({length:8},(_,index)=>index+1).map(count=>(
                                <button
                                  key={count}
                                  type="button"
                                  className={String(count)===chargeCount ? "is-selected" : ""}
                                  aria-pressed={String(count)===chargeCount}
                                  onClick={()=>setChargeCount(String(count))}
                                >
                                  <strong>{count}</strong>
                                  <small>{(1+count*0.2).toFixed(1).replace(".",",")}x</small>
                                </button>
                              ))}
                            </div>
                            <p>8 cargas = dano máximo. Você acumula até 4 ações por turno e continua no próximo, sem perder o progresso.</p>
                          </div>
                        </div>
                        <div className="raid-wizard-rules">
                          <p><strong>4 ações por turno:</strong> cada carga consome 1 ação. Você pode carregar até 4 vezes por turno e guardar o progresso para os próximos dias.</p>
                          <p><strong>Limite absoluto:</strong> 8 cargas acumuladas · multiplicador máximo de dano: 2,6x.</p>
                          <p>Carregar magia não consome sua movimentação. A liberação da magia é gratuita.</p>
                        </div>
                        <button className="raid-special-action" onClick={() => setPendingWizardAction("start")} disabled={busy || exhausted || !chargeCount}>
                          <WandSparkles size={17}/> Preparar canalização <small>1ª carga agora · até 4 ações por turno</small>
                        </button>
                        {pendingWizardAction === "start" && (
                          <div className="raid-wizard-confirm" role="group" aria-label="Confirmar início da canalização">
                            <p>Confirmar meta de {chargeCount} cargas de {ELEMENTS.find(item => item.key === element)?.label}? Esta ação registra a 1ª carga. Você poderá adicionar até 3 neste turno e completar as 4 restantes no próximo.</p>
                            <div>
                              <button type="button" onClick={() => { setPendingWizardAction(null); run("cast",{element,chargeCount:Number(chargeCount)}); }} disabled={busy}>CONFIRMAR CARGA</button>
                              <button type="button" className="is-cancel" onClick={() => setPendingWizardAction(null)} disabled={busy}>CANCELAR</button>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="raid-wizard-cast is-charging">
                        <strong>Canalização em andamento: {WEAKNESS_NAMES[player.wizard_charge_element]}</strong>
                        <div className="raid-wizard-progress-label">
                          <span>{player.wizard_charge_progress}/{player.wizard_charge_target} cargas acumuladas</span>
                          <strong>{(1 + player.wizard_charge_progress * 0.2).toFixed(1).replace(".", ",")}x</strong>
                        </div>
                        <div className="raid-wizard-progress" role="progressbar" aria-valuenow={player.wizard_charge_progress} aria-valuemin={0} aria-valuemax={player.wizard_charge_target}>
                          <span style={{width: (Math.min(100,(player.wizard_charge_progress / player.wizard_charge_target) * 100) + "%")}}/>
                        </div>
                        <div className="raid-wizard-rules">
                          <p><strong>Ações restantes neste turno:</strong> {remaining} de 4. Você pode adicionar até {Math.min(remaining, Math.max(0, player.wizard_charge_target - player.wizard_charge_progress))} carga(s) hoje.</p>
                          <p><strong>Limite:</strong> no máximo 8 cargas acumuladas e 2,6x de dano. O progresso permanece salvo entre os dias.</p>
                          <p>Carregar magia não consome sua movimentação. Liberar a magia não gasta ação adicional.</p>
                        </div>
                        {!wizardReady ? (
                          <>
                            <button className="raid-special-action" onClick={() => setPendingWizardAction("charge")} disabled={busy || exhausted || player.wizard_charge_progress >= 8}>
                              <Zap size={17}/> Preparar próxima carga <small>+1 carga · 1 ação</small>
                            </button>
                            {pendingWizardAction === "charge" && (
                              <div className="raid-wizard-confirm" role="group" aria-label="Confirmar próxima carga">
                                <p>Adicionar 1 carga à magia de {WEAKNESS_NAMES[player.wizard_charge_element]}? O progresso será salvo mesmo quando o turno terminar.</p>
                                <div>
                                  <button type="button" onClick={() => { setPendingWizardAction(null); run("charge"); }} disabled={busy}>CONFIRMAR CARGA</button>
                                  <button type="button" className="is-cancel" onClick={() => setPendingWizardAction(null)} disabled={busy}>CANCELAR</button>
                                </div>
                              </div>
                            )}
                          </>
                        ) : (
                          <button className="raid-special-action" onClick={() => run("release")} disabled={busy}>
                            <Sparkles size={17}/> Liberar magia <small>Ataca o chefe · Sem custo de ação · Multiplicador {(1 + player.wizard_charge_target * 0.2).toFixed(1).replace(".", ",")}x</small>
                          </button>
                        )}
                      </div>
                    )}
                  </>
                )}
                {player.class_key === "hunter" && (
                  <div className="raid-action-grid">
                    <button onClick={() => run("attack")} disabled={busy || exhausted}><Swords size={17}/> Ataque <small>80 dano</small></button>
                    <button onClick={() => run("precision")} disabled={busy || exhausted}><Crosshair size={17}/> Tiro Preciso <small>130 dano</small></button>
                  </div>
                )}
                {player.class_key === "cleric" && (
                  <div className="raid-action-grid">
                    <button onClick={() => run("attack")} disabled={busy || exhausted}><Swords size={17}/> Ataque básico <small>60 dano</small></button>
                    <button onClick={() => run("light")} disabled={busy || remaining < 2}><Sparkles size={17}/> Luz Sagrada <small>65 dano · 2 ações · 3,2x na fraqueza</small></button>
                    <button className="is-support" onClick={() => run("heal")} disabled={busy || remaining < 2}><HeartPulse size={17}/> Cura em Grupo <small>2 ações · Recupera 25% do HP máximo de cada herói</small></button>
                    <button className="is-support" onClick={() => run("buff")} disabled={busy || remaining < 1 || game.group_buff_active}><Sparkles size={17}/> Bênção <small>+25% dano · 1 ação</small></button>
                    <button className="is-support" onClick={() => run("defense_buff")} disabled={busy || remaining < 1 || game.group_defense_active}><ShieldCheck size={17}/> Proteção Divina <small>+25% defesa do grupo · 1 ação</small></button>
                    <button className="is-support" onClick={() => run("resurrect")} disabled={busy || remaining < 3 || !bossProgress.some(hero => hero.defeated)}><HeartPulse size={17}/> Ressurreição <small>3 ações · revive com 40% HP</small></button>
                  </div>
                )}
                <div className="raid-potion-row">
                  <button onClick={() => run("potion")} disabled={busy || exhausted || player.potions_remaining <= 0 || player.hp >= player.max_hp}>
                    <Droplet size={16}/> Usar poção <small>Recupera 35% do HP · restam {player.potions_remaining}</small>
                  </button>
                </div>
                {exhausted && <p className="raid-actions-exhausted">Você usou todas as ações de hoje. O próximo ciclo começa amanhã.</p>}
              </div>
            )}
          </div>

          <aside className="raid-party-panel">
            <div className="raid-party-heading"><Users size={17}/><strong>Heróis da expedição</strong><span>{partyCount}</span></div>
            <div className="raid-party-composition">
              {Object.entries(CLASSES).map(([key, item]) => {
                const Icon = item.icon;
                return <div key={key}><Icon size={14}/><span>{item.name}</span><strong>{game.party?.[key] || 0}</strong></div>;
              })}
            </div>
            <div className="raid-party-roster">
              {bossProgress.length === 0 ? <p>Nenhum herói escolheu uma classe ainda.</p> : bossProgress.map(hero => {
                const heroClass = CLASSES[hero.class_key];
                const Icon = heroClass?.icon || Shield;
                return <div className={hero.defeated ? "raid-party-member is-defeated" : "raid-party-member"} key={hero.user_id}>
                  <span className="raid-party-member-icon"><Icon size={14}/></span>
                  <div className="raid-party-member-main">
                    <strong>{hero.name}</strong>
                    <small>{heroClass?.name || hero.class_key} · {hero.hp}/{hero.max_hp} HP</small>
                    <HPBar value={hero.hp} max={hero.max_hp}/>
                  </div>
                  {hero.defeated && <Skull size={15}/>}
                </div>;
              })}
            </div>
            <div className="raid-party-note"><ShieldCheck size={14}/> O progresso é compartilhado. Todos os heróis lutam pela mesma expedição, mesmo offline.</div>
          </aside>
        </div>
      )}

      {notice && <div className="raid-game-notice is-success"><CheckCircle2 size={15}/>{notice}</div>}
      {error && <div className="raid-game-notice is-error">{error}</div>}
      {busy && <div className="raid-game-busy"><LoaderCircle className="raid-spin" size={16}/> Registrando ação no campo de batalha...</div>}
      <div className="raid-game-deadline"><Clock3 size={13}/> Derrotem todos os guardiões até 31/12/2026 para concluir a Raid.</div>
    </section>
  );
}
