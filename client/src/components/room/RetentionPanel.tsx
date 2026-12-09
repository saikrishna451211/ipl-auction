import React, { useEffect, useMemo, useState } from 'react';
import { Shield, CheckCircle2, Plus, Trash2, Sparkles, Play, AlertTriangle, ArrowLeftRight, Clock, Lock } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatMoneyCr, roleLabel, type CatalogPlayer, type RoomSnapshot } from '../../types/auction';
import { FranchiseBadge } from '../FranchiseBadge';

interface RetentionPanelProps {
  snapshot: RoomSnapshot;
  currentParticipantId: string;
  myFranchiseCode: string | null;
  isHost: boolean;
  onNavigateTab: (tab: 'LOBBY' | 'TRADING' | 'RETENTION' | 'LIVE' | 'SQUADS' | 'UNSOLD' | 'RESULTS') => void;
}

export const RetentionPanel: React.FC<RetentionPanelProps> = ({
  snapshot,
  currentParticipantId,
  myFranchiseCode,
  isHost,
  onNavigateTab,
}) => {
  const { room, franchises, retentions } = snapshot;
  const [selectedFranchise, setSelectedFranchise] = useState<string>(myFranchiseCode || 'CSK');
  const [poolPlayers, setPoolPlayers] = useState<CatalogPlayer[]>([]);
  const [search, setSearch] = useState('');
  const [onlyPrevTeam, setOnlyPrevTeam] = useState(true);
  const [draftIds, setDraftIds] = useState<Array<{ playerId: string; requestedSalaryCr: number | null }>>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (room.status !== 'RETENTION' || !room.retention_expires_at) {
      setSecondsLeft(0);
      return;
    }
    const update = () => {
      const left = Math.max(0, Math.ceil((new Date(room.retention_expires_at!).getTime() - Date.now()) / 1000));
      setSecondsLeft(left);
    };
    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [room.status, room.retention_expires_at]);

  useEffect(() => {
    if (myFranchiseCode && !isHost) {
      setSelectedFranchise(myFranchiseCode);
    }
  }, [myFranchiseCode, isHost]);

  useEffect(() => {
    apiRequest<{ players: CatalogPlayer[] }>(`/players?season=${room.season_year}`)
      .then((d) => setPoolPlayers(d.players))
      .catch(() => {});
  }, [room.season_year]);

  // Sync draft with saved retentions for selectedFranchise
  useEffect(() => {
    const current = retentions
      .filter((r) => r.franchise_code === selectedFranchise)
      .sort((a, b) => a.slot_number - b.slot_number);
    setDraftIds(
      current.map((r) => ({
        playerId: r.player_id,
        requestedSalaryCr: r.actual_salary_cr,
      }))
    );
  }, [selectedFranchise, retentions]);

  const rf = franchises.find((f) => f.franchise_code === selectedFranchise);
  const canEditSelected =
    (room.status === 'LOBBY' || room.status === 'RETENTION') &&
    (isHost || myFranchiseCode === selectedFranchise);

  const playerMap = useMemo(() => new Map(poolPlayers.map((p) => [p.id, p])), [poolPlayers]);

  // Live preview of deductions based on official aggregate season slabs
  const preview = useMemo(() => {
    const slabs = room.config.retentionSlabs;
    let cappedIdx = 0;
    let cappedSlabTotal = 0;
    let cappedSalaryTotal = 0;
    let uncappedSlabTotal = 0;
    let uncappedSalaryTotal = 0;
    const cappedTotal = draftIds.filter((d) => playerMap.get(d.playerId)?.is_capped ?? true).length;

    const rows = draftIds.map((item, idx) => {
      const p = playerMap.get(item.playerId);
      const isCapped = p?.is_capped ?? true;
      let slab = 4;
      if (slabs.mode === 'FIXED_2025_SLABS') {
        slab = isCapped ? slabs.cappedSlabsCr[cappedIdx++] ?? 14 : slabs.uncappedSlabCr;
      } else if (slabs.mode === 'TIERED_2022_SLABS') {
        slab = isCapped ? slabs.tiered2022?.[cappedTotal]?.[cappedIdx++] ?? 6 : slabs.uncappedSlabCr;
      } else {
        slab = item.requestedSalaryCr ?? p?.retention_price_cr ?? p?.base_price_cr ?? 1;
      }
      const salary = item.requestedSalaryCr ?? slab;
      if (isCapped) {
        cappedSlabTotal += slab;
        cappedSalaryTotal += salary;
      } else {
        uncappedSlabTotal += slab;
        uncappedSalaryTotal += salary;
      }
      return { item, player: p, slot: idx + 1, slab, salary };
    });

    const total =
      slabs.mode === 'ACTUAL_CONTRACT'
        ? cappedSalaryTotal + uncappedSalaryTotal
        : Math.max(cappedSlabTotal, cappedSalaryTotal) + Math.max(uncappedSlabTotal, uncappedSalaryTotal);

    const rtmCards = room.config.rtmEnabled
      ? Math.max(0, room.config.rtmMaxCombinedWithRetentions - draftIds.length)
      : 0;
    return {
      rows,
      total: Number(total.toFixed(2)),
      remaining: Math.max(0, Number(((rf?.total_purse_cr ?? room.config.basePurseCr) - total).toFixed(2))),
      rtmCards,
    };
  }, [draftIds, playerMap, room.config, rf?.total_purse_cr]);

  const retainedByOthers = useMemo(
    () => new Set(retentions.filter((r) => r.franchise_code !== selectedFranchise).map((r) => r.player_id)),
    [retentions, selectedFranchise]
  );

  const availableCandidates = useMemo(() => {
    const selectedSet = new Set(draftIds.map((d) => d.playerId));
    return poolPlayers.filter((p) => {
      if (selectedSet.has(p.id)) return false;
      if (retainedByOthers.has(p.id)) return false;
      if (onlyPrevTeam && p.previous_franchise_code !== selectedFranchise && p.current_franchise_code !== selectedFranchise) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!p.name.toLowerCase().includes(q) && !p.nationality.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [poolPlayers, draftIds, retainedByOthers, onlyPrevTeam, selectedFranchise, search]);

  const handleAddRetention = (p: CatalogPlayer) => {
    setError(null);
    setSuccess(null);
    if (draftIds.length >= room.config.maxRetentions) {
      setError(`Maximum ${room.config.maxRetentions} retentions allowed.`);
      return;
    }
    setDraftIds((prev) => [
      ...prev,
      { playerId: p.id, requestedSalaryCr: p.retention_price_cr ?? null },
    ]);
  };

  const handleRemoveRetention = (playerId: string) => {
    setError(null);
    setSuccess(null);
    setDraftIds((prev) => prev.filter((d) => d.playerId !== playerId));
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await apiRequest(`/rooms/${room.id}/retentions`, {
        method: 'POST',
        body: JSON.stringify({
          actorParticipantId: currentParticipantId,
          franchiseCode: selectedFranchise,
          retentions: draftIds,
        }),
      });
      setSuccess(`Saved retentions for ${selectedFranchise}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save retentions');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitAndLock = async () => {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await apiRequest<{ movedToTrading: boolean }>(`/rooms/${room.id}/retentions/submit`, {
        method: 'POST',
        body: JSON.stringify({
          actorParticipantId: currentParticipantId,
          franchiseCode: selectedFranchise,
          retentions: draftIds,
        }),
      });
      if (res.movedToTrading) {
        setSuccess('All teams submitted retentions! Moving to 5-minute Trade Window...');
        onNavigateTab('TRADING');
      } else {
        setSuccess(`Submitted & locked retentions for ${selectedFranchise}. Waiting for other teams.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit retentions');
    } finally {
      setSaving(false);
    }
  };

  const handleEndRetentionNow = async () => {
    setSaving(true);
    setError(null);
    try {
      await apiRequest(`/rooms/${room.id}/phase/end-retention`, {
        method: 'POST',
        body: JSON.stringify({ hostParticipantId: currentParticipantId }),
      });
      onNavigateTab('TRADING');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to end retention phase');
    } finally {
      setSaving(false);
    }
  };

  const handleLoadOfficial = async (allTeams = false) => {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await apiRequest(`/rooms/${room.id}/retentions/load-official`, {
        method: 'POST',
        body: JSON.stringify({
          actorParticipantId: currentParticipantId,
          franchiseCode: allTeams ? undefined : selectedFranchise,
        }),
      });
      setSuccess(
        allTeams
          ? `Loaded official IPL ${room.season_year} retentions for all 10 franchises.`
          : `Loaded official IPL ${room.season_year} retentions for ${selectedFranchise}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load official retentions');
    } finally {
      setSaving(false);
    }
  };

  const handleStartLive = async () => {
    setSaving(true);
    setError(null);
    try {
      await apiRequest(`/rooms/${room.id}/start`, {
        method: 'POST',
        body: JSON.stringify({ hostParticipantId: currentParticipantId }),
      });
      onNavigateTab('LIVE');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start auction');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Franchise Switcher */}
      <div className="navy-card rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
              <Shield className="w-5 h-5 text-[#D4AF37]" />
              Retention & RTM Desk — IPL {room.season_year} ({room.auction_type})
            </h2>
            {room.status === 'RETENTION' && room.retention_expires_at && (
              <span
                className={`px-3 py-1 rounded-xl border font-mono-num text-xs font-extrabold flex items-center gap-1.5 ${
                  secondsLeft <= 30
                    ? 'bg-red-500/20 border-red-400 text-red-300 animate-pulse'
                    : 'bg-[#060D1E] border-[#D4AF37]/50 text-[#F6E27A]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')} left → Auto-Trade
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Max {room.config.maxRetentions} retentions
            {room.config.maxCappedRetentions !== null && ` (max ${room.config.maxCappedRetentions} capped`}
            {room.config.maxUncappedRetentions !== null && `, max ${room.config.maxUncappedRetentions} uncapped)`}
            {' • '}
            {snapshot.readiness
              ? `Submitted: ${snapshot.readiness.lockedRetentionsCount}/${snapshot.readiness.assignedFranchisesCount} assigned teams`
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isHost && (room.status === 'LOBBY' || room.status === 'RETENTION') && (
            <>
              <button
                onClick={() => handleLoadOfficial(true)}
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-[#D4AF37]/40 text-xs font-bold text-[#F6E27A] flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Load Official {room.season_year} Retentions (All 10)
              </button>
              {room.status === 'RETENTION' && (
                <button
                  onClick={handleEndRetentionNow}
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/45 text-xs font-bold text-purple-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  End Retention & Move to Trade
                </button>
              )}
              <button
                onClick={handleStartLive}
                disabled={saving}
                className="px-5 py-2 rounded-xl gold-gradient text-[#060D1E] font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Lock & Start Auction
              </button>
            </>
          )}
        </div>
      </div>

      {/* Franchise Selector Strip */}
      <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
        {franchises.map((f) => {
          const active = f.franchise_code === selectedFranchise;
          return (
            <button
              key={f.franchise_code}
              onClick={() => setSelectedFranchise(f.franchise_code)}
              className={`p-2 rounded-xl border flex flex-col items-center gap-1 transition cursor-pointer ${
                active
                  ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-white'
                  : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10'
              }`}
            >
              <FranchiseBadge
                code={f.franchise_code}
                primaryColor={f.primary_color}
                secondaryColor={f.secondary_color}
                size="xs"
              />
              <span className="text-[11px] font-bold">{f.franchise_code}</span>
              <span className="text-[10px] font-mono-num text-[#F6E27A]">
                {f.retained_count} ret
              </span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-400/40 text-red-200 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}
      {success && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {success}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Selected Franchise Retentions */}
        <div className="lg:col-span-6 navy-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {rf && (
                <FranchiseBadge
                  code={rf.franchise_code}
                  primaryColor={rf.primary_color}
                  secondaryColor={rf.secondary_color}
                  size="sm"
                />
              )}
              <div>
                <h3 className="font-bold text-base text-white">{rf?.name || selectedFranchise}</h3>
                <p className="text-[11px] text-slate-400">
                  {canEditSelected ? 'Editable before live auction starts' : 'Read-only view'}
                </p>
              </div>
            </div>

            {canEditSelected && (
              <button
                onClick={() => handleLoadOfficial(false)}
                disabled={saving}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-[11px] font-semibold text-[#F6E27A] cursor-pointer"
              >
                Load Official {selectedFranchise}
              </button>
            )}
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-[#060D1E]/80 border border-white/10">
              <div className="text-[10px] text-slate-400">Deduction</div>
              <div className="font-mono-num text-sm font-bold text-rose-300">
                {formatMoneyCr(preview.total)}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#060D1E]/80 border border-white/10">
              <div className="text-[10px] text-slate-400">Remaining</div>
              <div className="font-mono-num text-sm font-bold text-emerald-300">
                {formatMoneyCr(preview.remaining)}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#060D1E]/80 border border-white/10">
              <div className="text-[10px] text-slate-400">Retained</div>
              <div className="font-mono-num text-sm font-bold text-white">
                {draftIds.length}/{room.config.maxRetentions}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#060D1E]/80 border border-white/10">
              <div className="text-[10px] text-slate-400">RTM Cards</div>
              <div className="font-mono-num text-sm font-bold text-[#F6E27A]">
                {preview.rtmCards}
              </div>
            </div>
          </div>

          {/* Retained List */}
          <div className="space-y-2">
            {preview.rows.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-white/15 rounded-xl">
                No players retained yet for {selectedFranchise}. Select players from the pool on the right or load official retentions.
              </div>
            ) : (
              preview.rows.map(({ item, player, slot, slab, salary }) => (
                <div
                  key={item.playerId}
                  className="p-3 rounded-xl bg-[#060D1E]/75 border border-white/10 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white flex items-center gap-2">
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#D4AF37]/20 text-[#F6E27A]">
                        #{slot}
                      </span>
                      <span className="truncate">{player?.name || 'Retained Player'}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {player ? `${roleLabel(player.playing_role)} • ${player.nationality} • ${player.is_capped ? 'Capped' : 'Uncapped'}` : ''}{' '}
                      (Slab: {formatMoneyCr(slab)})
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="number"
                      step="0.25"
                      min={slab}
                      disabled={!canEditSelected}
                      value={salary}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setDraftIds((prev) =>
                          prev.map((d) =>
                            d.playerId === item.playerId ? { ...d, requestedSalaryCr: val } : d
                          )
                        );
                      }}
                      className="w-20 px-2 py-1 rounded-lg bg-[#0A142B] border border-white/15 font-mono-num text-xs font-bold text-[#F6E27A] text-right"
                    />
                    {canEditSelected && (
                      <button
                        onClick={() => handleRemoveRetention(item.playerId)}
                        className="p-1.5 rounded-lg bg-red-500/15 text-red-300 hover:bg-red-500/25 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {canEditSelected && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                onClick={handleSave}
                disabled={saving}
                className="py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-[#D4AF37]/40 text-[#F6E27A] font-bold text-xs cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Saving...' : `Save Draft (${selectedFranchise})`}
              </button>
              <button
                onClick={handleSubmitAndLock}
                disabled={saving || Boolean(rf?.retention_locked && !isHost)}
                className="py-3 rounded-xl gold-gradient text-[#060D1E] font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Lock className="w-3.5 h-3.5" />
                {rf?.retention_locked ? `Submitted (${selectedFranchise})` : `Submit Retention (${selectedFranchise})`}
              </button>
            </div>
          )}
        </div>

        {/* Eligible Player Picker */}
        <div className="lg:col-span-6 navy-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-sm text-white">Eligible Retention Pool</h3>
            <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyPrevTeam}
                onChange={(e) => setOnlyPrevTeam(e.target.checked)}
                className="accent-[#D4AF37]"
              />
              Only {selectedFranchise} previous squad
            </label>
          </div>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search player name..."
            className="w-full px-3.5 py-2 rounded-xl bg-[#060D1E] border border-white/15 text-xs text-white"
          />

          <div className="max-h-[420px] overflow-y-auto space-y-2 pr-1">
            {availableCandidates.slice(0, 50).map((p) => (
              <div
                key={p.id}
                className="p-2.5 rounded-xl bg-[#060D1E]/60 border border-white/10 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{p.name}</div>
                  <div className="text-[11px] text-slate-400">
                    {roleLabel(p.playing_role)} • {p.nationality} • {p.is_capped ? 'Capped' : 'Uncapped'}
                    {p.previous_franchise_code ? ` • Prev: ${p.previous_franchise_code}` : ''}
                  </div>
                </div>
                {canEditSelected && (
                  <button
                    onClick={() => handleAddRetention(p)}
                    className="px-3 py-1.5 rounded-lg bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30 border border-[#D4AF37]/40 text-[#F6E27A] text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Retain
                  </button>
                )}
              </div>
            ))}
            {availableCandidates.length === 0 && (
              <div className="py-8 text-center text-xs text-slate-400">
                No matching players. Uncheck "Only {selectedFranchise} previous squad" to browse all players.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
