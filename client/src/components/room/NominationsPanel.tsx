import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Gavel,
  ListPlus,
  Lock,
  Play,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  StopCircle,
  Users,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatMoneyCr, roleLabel, type RoomSnapshot } from '../../types/auction';
import { FranchiseBadge } from '../FranchiseBadge';

interface NominationsPanelProps {
  snapshot: RoomSnapshot;
  currentParticipantId: string;
  myFranchiseCode: string | null;
  isHost: boolean;
}

export const NominationsPanel: React.FC<NominationsPanelProps> = ({
  snapshot,
  currentParticipantId,
  myFranchiseCode,
  isHost,
}) => {
  const { room, franchises, nominations, readiness } = snapshot;
  const [selectedFranchise, setSelectedFranchise] = useState<string>(
    myFranchiseCode || franchises[0]?.franchise_code || 'CSK'
  );
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(360);

  useEffect(() => {
    if (myFranchiseCode) setSelectedFranchise(myFranchiseCode);
  }, [myFranchiseCode]);

  // Countdown timer synced to server nomination_expires_at
  useEffect(() => {
    if (room.status !== 'NOMINATIONS' || !room.nomination_expires_at) {
      setSecondsLeft(0);
      return;
    }
    const update = () => {
      const ms = new Date(room.nomination_expires_at!).getTime() - Date.now();
      setSecondsLeft(Math.max(0, Math.ceil(ms / 1000)));
    };
    update();
    const id = setInterval(update, 500);
    return () => clearInterval(id);
  }, [room.status, room.nomination_expires_at]);

  // Load current team's saved nominations when round or team changes
  const itemsForTeam = useMemo(
    () => (nominations?.items || []).filter((n) => n.franchise_code === selectedFranchise),
    [nominations?.items, selectedFranchise]
  );

  useEffect(() => {
    setSelectedPlayerIds(itemsForTeam.map((n) => n.player_id));
  }, [selectedFranchise, room.nomination_round]);

  const activeFranchise = franchises.find((f) => f.franchise_code === selectedFranchise);
  const canEditSelected = isHost || myFranchiseCode === selectedFranchise;
  const isNominationOpen = room.status === 'NOMINATIONS';
  const isNominationReady = room.status === 'NOMINATION_READY';
  const isLocked = Boolean(activeFranchise?.nomination_submitted) || !isNominationOpen;

  const filteredCandidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (nominations?.candidates || []).filter((c) => {
      if (roleFilter !== 'ALL' && c.playing_role !== roleFilter) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.nationality.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [nominations?.candidates, search, roleFilter]);

  // Distinct nominated player IDs across all teams in this round
  const uniqueNominatedPlayers = useMemo(() => {
    const byPlayer = new Map<
      string,
      {
        player_id: string;
        name: string;
        nationality: string;
        playing_role: string;
        is_overseas: boolean;
        franchises: string[];
      }
    >();
    for (const item of nominations?.items || []) {
      const existing = byPlayer.get(item.player_id);
      if (existing) {
        if (!existing.franchises.includes(item.franchise_code)) {
          existing.franchises.push(item.franchise_code);
        }
      } else {
        byPlayer.set(item.player_id, {
          player_id: item.player_id,
          name: item.name,
          nationality: item.nationality,
          playing_role: item.playing_role,
          is_overseas: item.is_overseas,
          franchises: [item.franchise_code],
        });
      }
    }
    return Array.from(byPlayer.values());
  }, [nominations?.items]);

  const togglePlayer = (playerId: string) => {
    if (!canEditSelected || isLocked) return;
    setSelectedPlayerIds((prev) => {
      if (prev.includes(playerId)) return prev.filter((id) => id !== playerId);
      if (prev.length >= 15) {
        setError('Each team can nominate up to 15 players per nomination round.');
        return prev;
      }
      setError(null);
      return [...prev, playerId];
    });
  };

  const handleOpenNominations = async () => {
    setSaving(true);
    setError(null);
    setStatusMsg(null);
    try {
      await apiRequest(`/rooms/${room.id}/nominations/open`, {
        method: 'POST',
        body: JSON.stringify({ hostParticipantId: currentParticipantId, durationSeconds: 360 }),
      });
      setStatusMsg('Nominations window opened for 6:00 minutes!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to open nominations');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (submitAndLock: boolean) => {
    setSaving(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await apiRequest<{ count: number; movedToReady: boolean }>(
        `/rooms/${room.id}/nominations/submit`,
        {
          method: 'POST',
          body: JSON.stringify({
            actorParticipantId: currentParticipantId,
            franchiseCode: selectedFranchise,
            playerIds: selectedPlayerIds,
            submitAndLock,
          }),
        }
      );
      setStatusMsg(
        submitAndLock
          ? res.movedToReady
            ? 'All teams submitted! Host can now click Start Nominated Bidding.'
            : `Submitted ${res.count} nominated players for ${selectedFranchise}.`
          : `Saved draft (${res.count} players) for ${selectedFranchise}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit nominations');
    } finally {
      setSaving(false);
    }
  };

  const handleEndNominations = async () => {
    setSaving(true);
    setError(null);
    setStatusMsg(null);
    try {
      await apiRequest(`/rooms/${room.id}/nominations/end`, {
        method: 'POST',
        body: JSON.stringify({ hostParticipantId: currentParticipantId }),
      });
      setStatusMsg(
        'Nomination window ended. Players selected by teams so far are ready for Special Nominated Bidding.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to end nominations');
    } finally {
      setSaving(false);
    }
  };

  const handleStartNominatedBidding = async () => {
    setSaving(true);
    setError(null);
    setStatusMsg(null);
    try {
      await apiRequest(`/rooms/${room.id}/nominations/start`, {
        method: 'POST',
        body: JSON.stringify({ hostParticipantId: currentParticipantId }),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start nominated bidding');
    } finally {
      setSaving(false);
    }
  };

  const formatMmSs = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-5">
      {/* Banner */}
      <div className="navy-card-strong rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
              <ListPlus className="w-6 h-6 text-purple-300" />
              Special Player Nominations {room.nomination_round > 0 ? `(Round #${room.nomination_round})` : ''}
            </h2>
            <span
              className={`px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider ${
                isNominationOpen
                  ? 'bg-purple-500/20 text-purple-200 border border-purple-400/40'
                  : isNominationReady
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                  : 'bg-slate-700/60 text-slate-300 border border-white/10'
              }`}
            >
              {isNominationOpen
                ? 'Accepting Team Lists'
                : isNominationReady
                ? 'Ready for Nominated Bidding'
                : 'Closed / Standby'}
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Host can call nominations any time. Each franchise proposes up to 15 queued/unsold players for a special priority auction slot. Closes after all teams submit, after 6:00 minutes, or when Host clicks End Nomination.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isNominationOpen && (
            <div className="px-4 py-2 rounded-xl bg-[#060D1E] border border-purple-400/40 flex items-center gap-2 font-mono-num">
              <Clock className="w-4 h-4 text-purple-300" />
              <span className="text-lg font-extrabold text-purple-200">{formatMmSs(secondsLeft)}</span>
            </div>
          )}

          {isHost && !isNominationOpen && !isNominationReady && (
            <button
              onClick={handleOpenNominations}
              disabled={saving || room.status === 'LOBBY' || room.status === 'RETENTION' || room.status === 'TRADING'}
              className="px-5 py-2.5 rounded-xl gold-gradient text-[#060D1E] font-extrabold text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <ListPlus className="w-4 h-4" /> Call Nominations (6:00)
            </button>
          )}

          {isHost && isNominationOpen && (
            <button
              onClick={handleEndNominations}
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/45 text-amber-200 font-extrabold text-xs flex items-center gap-2 cursor-pointer"
            >
              <StopCircle className="w-4 h-4" /> End Nomination Now
            </button>
          )}

          {isHost && isNominationReady && (
            <button
              onClick={handleStartNominatedBidding}
              disabled={saving}
              className="px-6 py-3 rounded-xl gold-gradient text-[#060D1E] font-extrabold text-xs sm:text-sm flex items-center gap-2 shadow-lg shadow-[#D4AF37]/25 cursor-pointer"
            >
              <Play className="w-4 h-4" /> Start Nominated Bidding ({uniqueNominatedPlayers.length} Players)
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-400/40 text-red-200 text-xs flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}
      {statusMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {statusMsg}
        </div>
      )}

      {/* Team Submission Tracker */}
      {(isNominationOpen || isNominationReady) && (
        <div className="navy-card rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#D4AF37]" />
              Team Nomination Submissions (
              {readiness?.submittedNominationsCount ?? 0}/{readiness?.assignedFranchisesCount ?? 0} Teams Submitted)
            </span>
            {isNominationReady && !isHost && (
              <span className="text-emerald-300 font-semibold">
                Waiting for Host to click Start Nominated Bidding...
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {franchises.map((f) => {
              const count = (nominations?.items || []).filter(
                (i) => i.franchise_code === f.franchise_code
              ).length;
              const isSelected = selectedFranchise === f.franchise_code;
              return (
                <button
                  key={f.franchise_code}
                  onClick={() => setSelectedFranchise(f.franchise_code)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer transition ${
                    isSelected
                      ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F6E27A]'
                      : 'bg-[#060D1E] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <FranchiseBadge code={f.franchise_code} size="xs" />
                  <span>{f.franchise_code}</span>
                  <span className="text-[10px] font-mono-num text-slate-400">({count})</span>
                  {f.nomination_submitted && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Split Workspace: Candidate Picker + Live Nominated List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 navy-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#D4AF37]" />
                Select Nomination Players — {selectedFranchise} ({selectedPlayerIds.length}/15)
              </h3>
              <p className="text-[11px] text-slate-400">
                {!isNominationOpen
                  ? 'Open a nomination round first to select and submit players.'
                  : activeFranchise?.nomination_submitted
                  ? `${selectedFranchise} has submitted & locked its nominations.`
                  : canEditSelected
                  ? 'Tick players you want pushed to the front as Special Nominated Lots, then click Submit Nomination.'
                  : 'Viewing another franchise (Host or assigned owner can edit).'}
              </p>
            </div>

            {isNominationOpen && canEditSelected && !activeFranchise?.nomination_submitted && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleSubmit(false)}
                  disabled={saving}
                  className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white cursor-pointer"
                >
                  Save Draft
                </button>
                <button
                  onClick={() => handleSubmit(true)}
                  disabled={saving}
                  className="px-4 py-2 rounded-xl gold-gradient text-[#060D1E] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Submit Nomination
                </button>
              </div>
            )}

            {activeFranchise?.nomination_submitted && (
              <span className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs font-bold flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" /> Submitted
              </span>
            )}
          </div>

          {isNominationOpen ? (
            <>
              <div className="flex flex-wrap gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search queued or unsold players..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#060D1E] border border-white/15 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#060D1E] border border-white/15 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                >
                  <option value="ALL">All Roles</option>
                  <option value="BATTER">Batters</option>
                  <option value="WICKETKEEPER">Wicketkeepers</option>
                  <option value="ALL_ROUNDER">All-Rounders</option>
                  <option value="BOWLER">Bowlers</option>
                </select>
              </div>

              <div className="max-h-[420px] overflow-y-auto space-y-2 pr-1">
                {filteredCandidates.map((c) => {
                  const checked = selectedPlayerIds.includes(c.player_id);
                  return (
                    <button
                      type="button"
                      key={c.player_id}
                      disabled={!canEditSelected || isLocked}
                      onClick={() => togglePlayer(c.player_id)}
                      className={`w-full text-left p-3 rounded-xl border flex items-center justify-between gap-3 transition ${
                        checked
                          ? 'bg-purple-500/20 border-purple-400 text-white'
                          : 'bg-[#060D1E]/75 border-white/10 text-slate-300 hover:border-white/25'
                      } disabled:opacity-65 cursor-pointer`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold truncate">
                          {c.name}{' '}
                          <span className="text-[10px] text-slate-400 font-normal">({c.nationality})</span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {roleLabel(c.playing_role)} • Base {formatMoneyCr(c.base_price_cr)} •{' '}
                          {c.lot_status === 'UNSOLD' ? 'Unsold Pool' : c.auction_set.replace(/_/g, ' ')}
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                          checked
                            ? 'bg-purple-400 text-[#060D1E]'
                            : 'bg-white/5 text-slate-300 border border-white/10'
                        }`}
                      >
                        {checked ? 'Selected ✓' : 'Select'}
                      </span>
                    </button>
                  );
                })}
                {filteredCandidates.length === 0 && (
                  <div className="py-10 text-center text-xs text-slate-400">
                    No matching queued/unsold players available to nominate.
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-xs text-slate-400">
              {isNominationReady
                ? 'Nominations have closed. Host can click Start Nominated Bidding above to auction the nominated players.'
                : 'No nomination round active right now. The Host can click "Call Nominations (6:00)" whenever teams want to submit special player requests.'}
            </div>
          )}
        </div>

        {/* Nominated Shortlist Summary */}
        <div className="lg:col-span-5 navy-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Gavel className="w-4 h-4 text-purple-300" />
              Nominated Auction Pool ({uniqueNominatedPlayers.length})
            </h3>
          </div>
          <p className="text-[11px] text-slate-400">
            These players will be auctioned immediately when Host clicks Start Nominated Bidding.
          </p>

          <div className="max-h-[440px] overflow-y-auto space-y-2 pr-1">
            {uniqueNominatedPlayers.map((p, idx) => (
              <div
                key={p.player_id}
                className="p-3 rounded-xl bg-[#060D1E]/75 border border-white/10 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">
                    <span className="text-[#F6E27A] mr-1.5">#{idx + 1}</span>
                    {p.name}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {roleLabel(p.playing_role)} • {p.nationality}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1 justify-end">
                  {p.franchises.map((code) => (
                    <span
                      key={code}
                      className="px-2 py-0.5 rounded-md bg-purple-500/20 border border-purple-400/35 text-[10px] font-bold text-purple-200"
                    >
                      {code}
                    </span>
                  ))}
                </div>
              </div>
            ))}
            {uniqueNominatedPlayers.length === 0 && (
              <div className="py-10 text-center text-xs text-slate-400">
                No players nominated yet in this round.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
