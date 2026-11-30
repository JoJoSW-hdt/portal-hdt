import React, { useEffect, useMemo, useState } from "react";
import { Check, Star } from "lucide-react";
import { BadgeTile } from "./PortalShared";

const newestFirst = (awards) => [...awards].sort((a, b) => new Date(b.granted_at || 0) - new Date(a.granted_at || 0));

export default function MyBadges({ awards, profile, supabase, onBadge, onSaved }) {
  const defaults = useMemo(() => newestFirst(awards).slice(0, 5).map(award => award.id), [awards]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [savedIds, setSavedIds] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const ownedIds = new Set(awards.map(award => award.id));
    const initial = Array.isArray(profile?.featured_badge_ids)
      ? profile.featured_badge_ids.filter(id => ownedIds.has(id)).slice(0, 5)
      : defaults;
    setSelectedIds(initial);
    setSavedIds(initial);
    setError("");
  }, [profile?.id, profile?.featured_badge_ids, defaults]);

  const selectedAwards = selectedIds
    .map(id => awards.find(award => award.id === id))
    .filter(Boolean);
  const orderedAwards = newestFirst(awards);
  const dirty = selectedIds.length !== savedIds.length || selectedIds.some((id, index) => id !== savedIds[index]);

  function toggleBadge(id) {
    setError("");
    setSelectedIds(current => {
      if (current.includes(id)) return current.filter(item => item !== id);
      if (current.length >= 5) {
        setError("Você já selecionou 5 badges. Retire uma antes de escolher outra.");
        return current;
      }
      return [...current, id];
    });
  }

  async function saveSelection() {
    setSaving(true);
    setError("");
    try {
      const { error: saveError } = await supabase.rpc("update_my_featured_badges", {
        p_badge_ids: selectedIds,
      });
      if (saveError) throw saveError;
      setSavedIds(selectedIds);
      await onSaved?.(selectedIds);
    } catch (err) {
      setError(err.message || "Não foi possível salvar suas badges em destaque.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="panel my-badges-panel">
      <div className="panel-heading">
        <div>
          <h3>Badges em destaque</h3>
          <p className="muted">Escolha até 5 conquistas para representar seu perfil.</p>
        </div>
        <span className="featured-badge-count">{selectedIds.length}/5</span>
      </div>

      <div className="badge-grid featured-badge-preview">
        {selectedAwards.map(award => <BadgeTile key={award.id} award={award} onClick={onBadge} />)}
      </div>
      {!selectedAwards.length && <p className="empty-copy">Escolha suas conquistas favoritas para elas aparecerem no seu perfil.</p>}

      <div className="featured-badge-picker">
        <strong><Star size={15}/> Escolher minhas badges</strong>
        <p>Toque nas conquistas para destacar ou retirar. A seleção fica visível para os outros membros.</p>
        <div className="featured-badge-options">
          {orderedAwards.map(award => {
            const selected = selectedIds.includes(award.id);
            return (
              <button
                type="button"
                key={award.id}
                className={`featured-badge-option ${selected ? "selected" : ""}`}
                aria-pressed={selected}
                onClick={() => toggleBadge(award.id)}
              >
                <img src={award.badges?.image_url} alt="" />
                <span>{award.badges?.name || "Badge"}</span>
                {selected && <Check size={15}/>}
              </button>
            );
          })}
        </div>
        {!awards.length && <p className="empty-copy">Você ainda não conquistou badges.</p>}
      </div>

      {error && <p className="member-admin-error" role="alert">{error}</p>}
      <div className="form-actions">
        <button type="button" className="primary-btn" disabled={!dirty || saving} onClick={saveSelection}>
          {saving ? "Salvando..." : "Salvar destaques"}
        </button>
        {dirty && <button type="button" className="outline-btn" disabled={saving} onClick={() => setSelectedIds(savedIds)}>Cancelar</button>}
      </div>
    </div>
  );
}
