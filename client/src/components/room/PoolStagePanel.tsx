import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Layers,
  Plane,
  Play,
  Shuffle,
  Sparkles,
  Vote,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatMoneyCr, roleLabel, type RoomSnapshot } from '../../types/auction';
import { PlayerAvatar } from '../PlayerAvatar';
import { FranchiseBadge } from '../FranchiseBadge';

interface PoolStagePanelProps {
  snapshot: RoomSnapshot;
  currentParticipantId: string;
  isHost: boolean;
}

export const PoolStagePanel: React.FC<PoolStagePanelProps> = ({
  snapshot,
  currentParticipantId,
  isHost,
}) => {
  const { room, poolVotes, poolPreview } = snapshot;
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isVoting = room.status === 'POOL_VOTING';
  const isPreview = room.status === 'POOL_PREVIEW';

  useEffect(() => {
    const expiresAt = isVoting
      ? room.pool_vote_expires_at
      : isPreview
      ? room.pool_preview_expires_at
      : null;

    if (!expiresAt) {
      setSecondsLeft(0);
      return;
    }

    const tick = () => {
      const ms = new Date(expiresAt).getTime() - Date.now();
      setSecondsLeft(Math.max(0, Math.ceil(ms / 1000)));
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [isVoting, isPreview, room.pool_vote_expires_at, room.pool_preview_expires_at]);

  const myVote = poolVotes?.votesByParticipant.find(
    (v) => v.participant_id === currentParticipantId
  )?.auction_set;

  const handleVote = async (auctionSet: string) => {
    setError(null);
    try {
      await apiRequest(`/rooms/${room.id}/pool-vote`, {
        method: 'POST',
        body: JSON.stringify({ participantId: currentParticipantId, auctionSet }),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cast pool vote');
    }
  };

  const handleFinalizeVote = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/rooms/${room.id}/pool-voting/finalize`, {
        method: 'POST',
        body: JSON.stringify({ hostParticipantId: currentParticipantId }),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to finalize pool vote');
    } finally {
      setBusy(false);
    }
  };

  const handleStartPreviewPool = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/rooms/${room.id}/pool-preview/start`, {
        method: 'POST',
        body: JSON.stringify({ hostParticipantId: currentParticipantId }),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start pool bidding');
    } finally {
      setBusy(false);
    }
  };

  const fmtMmSs = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

  if (isVoting) {
    return (
      <div className="space-y-5">
        <div className="navy-card-strong rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/20 border border-purple-400/40 text-purple-200 text-xs font-extrabold uppercase tracking-wider">
              <Vote className="w-3.5 h-3.5" /> Pool Completed — Vote Next Player Pool
            </div>
            <h2 className="font-display text-2xl font-bold text-white">
              Choose Which Pool Enters Next
            </h2>
            <p className="text-xs text-slate-400">
              Vote now! Once everyone votes (or timer ends), the winning pool enters a 2-minute Player Preview in randomized auction order.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-4 py-2 rounded-xl bg-[#060D1E] border border-purple-400/40 font-mono-num flex items-center gap-2">
              <Clock className="w-4 h-4 text-purple-300" />
              <span className="text-lg font-extrabold text-purple-200">{fmtMmSs(secondsLeft)}</span>
            </div>
            {isHost && (
              <button
                onClick={handleFinalizeVote}
                disabled={busy}
                className="px-5 py-2.5 rounded-xl gold-gradient text-[#060D1E] font-extrabold text-xs cursor-pointer"
              >
                Finalize Pool Vote Now
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-500/15 border border-red-400/40 text-xs text-red-200">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(poolVotes?.availableSets || []).map((s) => {
            const active = myVote === s.auctionSet;
            return (
              <button
                key={s.auctionSet}
                onClick={() => handleVote(s.auctionSet)}
                className={`p-5 rounded-2xl border text-left transition cursor-pointer flex flex-col justify-between gap-3 ${
                  active
                    ? 'bg-[#D4AF37]/20 border-[#D4AF37] shadow-lg shadow-[#D4AF37]/15'
                    : 'navy-card hover:border-white/30'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-bold text-white">
                      {s.auctionSet.replace(/_/g, ' ')}
                    </span>
                    {active && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    {s.remainingCount} players queued
                  </div>
                </div>

                <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                  <span className="text-[11px] text-slate-300 truncate">
                    {s.voterNames.length > 0 ? s.voterNames.join(', ') : 'No votes yet'}
                  </span>
                  <span className="font-mono-num text-sm font-extrabold text-[#F6E27A] shrink-0">
                    {s.votes} {s.votes === 1 ? 'vote' : 'votes'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (isPreview) {
    const previewPlayers = poolPreview?.players || [];
    const setLabel = (poolPreview?.auctionSet || room.current_auction_set || 'MARQUEE').replace(/_/g, ' ');

    return (
      <div className="space-y-5">
        <div className="navy-card-strong rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#F6E27A] text-xs font-extrabold uppercase tracking-wider">
                <Layers className="w-3.5 h-3.5" /> 2-Minute Pool Lineup Preview
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-500/15 border border-sky-400/35 text-sky-200 text-[11px] font-bold">
                <Shuffle className="w-3 h-3" /> Randomized Bidding Order
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              Up Next Pool: {setLabel} ({previewPlayers.length} Players)
            </h2>
            <p className="text-xs text-slate-400">
              Review all players coming up in {setLabel} during this 2-minute preview. Players will appear on the auction block in randomized order!
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="px-5 py-2.5 rounded-xl bg-[#060D1E] border border-[#D4AF37]/45 font-mono-num flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#D4AF37]" />
              <span className="text-xl font-extrabold text-[#F6E27A]">{fmtMmSs(secondsLeft)}</span>
            </div>
            {isHost && (
              <button
                onClick={handleStartPreviewPool}
                disabled={busy}
                className="px-5 py-3 rounded-xl gold-gradient text-[#060D1E] font-extrabold text-xs sm:text-sm flex items-center gap-2 shadow-lg shadow-[#D4AF37]/25 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                {busy ? 'Starting...' : 'Start Pool Bidding Now'}
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-500/15 border border-red-400/40 text-xs text-red-200">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {previewPlayers.map((p) => (
            <div
              key={p.lot_id}
              className="navy-card rounded-2xl p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <PlayerAvatar
                  name={p.name}
                  photoUrl={p.photo_url}
                  role={p.playing_role}
                  nationality={p.nationality}
                  previousFranchise={p.previous_franchise_code}
                  size="sm"
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate flex items-center gap-1.5">
                    {p.name}
                    {p.is_overseas && <Plane className="w-3 h-3 text-amber-300 shrink-0" />}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {roleLabel(p.playing_role)} • {p.nationality} • {p.is_capped ? 'Capped' : 'Uncapped'}
                  </div>
                  {p.previous_franchise_code && (
                    <div className="mt-1 inline-flex items-center gap-1 text-[10px] text-slate-300">
                      <span>Prev:</span>
                      <FranchiseBadge code={p.previous_franchise_code} size="xs" />
                      <span>{p.previous_franchise_code}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="text-[10px] text-slate-400 uppercase">Base</div>
                <div className="font-mono-num text-sm font-extrabold text-[#F6E27A]">
                  {formatMoneyCr(p.base_price_cr)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="navy-card rounded-2xl p-10 text-center space-y-3">
      <Sparkles className="w-8 h-8 text-[#D4AF37] mx-auto" />
      <h3 className="font-display text-lg font-bold text-white">No Active Pool Vote or Preview</h3>
      <p className="text-xs text-slate-400 max-w-md mx-auto">
        Pool voting automatically opens between pools once the current pool finishes, followed by a 2-minute lineup preview before randomized bidding begins.
      </p>
    </div>
  );
};
