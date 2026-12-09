import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Clock,
  CheckCircle2,
  XCircle,
  Vote,
  AlertTriangle,
  Play,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatMoneyCr, roleLabel, type RoomSnapshot } from '../../types/auction';
import { FranchiseBadge } from '../FranchiseBadge';

interface TradingPanelProps {
  snapshot: RoomSnapshot;
  currentParticipantId: string;
  myFranchiseCode: string | null;
  isHost: boolean;
  onNavigateTab: (tab: 'LOBBY' | 'TRADING' | 'RETENTION' | 'LIVE' | 'SQUADS' | 'UNSOLD' | 'RESULTS') => void;
}

export const TradingPanel: React.FC<TradingPanelProps> = ({
  snapshot,
  currentParticipantId,
  myFranchiseCode,
  isHost,
  onNavigateTab,
}) => {
  const { room, franchises, retentions, trades, tradeEndVotes } = snapshot;

  const [secondsLeft, setSecondsLeft] = useState(0);
  const [durationSec, setDurationSec] = useState(room.trade_duration_seconds || 300);
  const [proposerCode, setProposerCode] = useState(myFranchiseCode || 'MI');
  const [targetCode, setTargetCode] = useState(myFranchiseCode === 'PBKS' ? 'MI' : 'PBKS');
  const [tradeType, setTradeType] = useState<'PLAYER_SWAP' | 'ALL_CASH'>('PLAYER_SWAP');
  const [offeredPlayerId, setOfferedPlayerId] = useState('');
  const [requestedPlayerId, setRequestedPlayerId] = useState('');
  const [cashAdjustmentCr, setCashAdjustmentCr] = useState('0');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (myFranchiseCode) setProposerCode(myFranchiseCode);
  }, [myFranchiseCode]);

  useEffect(() => {
    if (room.status !== 'TRADING' || !room.trade_expires_at) {
      setSecondsLeft(0);
      return;
    }
    const update = () => {
      const left = Math.max(0, Math.ceil((new Date(room.trade_expires_at!).getTime() - Date.now()) / 1000));
      setSecondsLeft(left);
    };
    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [room.status, room.trade_expires_at]);

  const proposerRoster = retentions.filter((r) => r.franchise_code === proposerCode);
  const targetRoster = retentions.filter((r) => r.franchise_code === targetCode);

  useEffect(() => {
    if (proposerRoster.length > 0 && !proposerRoster.some((p) => p.player_id === offeredPlayerId)) {
      setOfferedPlayerId(proposerRoster[0].player_id);
    } else if (proposerRoster.length === 0) {
      setOfferedPlayerId('');
    }
  }, [proposerCode, retentions]);

  useEffect(() => {
    if (targetRoster.length > 0 && !targetRoster.some((p) => p.player_id === requestedPlayerId)) {
      setRequestedPlayerId(targetRoster[0].player_id);
    } else if (targetRoster.length === 0) {
      setRequestedPlayerId('');
    }
  }, [targetCode, retentions]);

  const isTradingOpen = room.status === 'TRADING';
  const hasVotedEnd = tradeEndVotes.votedParticipantIds.includes(currentParticipantId);
  const canStartOrEnd = room.status === 'LOBBY' || room.status === 'RETENTION' || room.status === 'TRADING';

  const handleStartTradeWindow = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/rooms/${room.id}/trades/start`, {
        method: 'POST',
        body: JSON.stringify({ hostParticipantId: currentParticipantId, durationSeconds: durationSec }),
      });
      setNotice(`Trade Window opened for ${durationSec} seconds.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start trade window');
    } finally {
      setBusy(false);
    }
  };

  const handleForceEndTrade = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/rooms/${room.id}/trades/end`, {
        method: 'POST',
        body: JSON.stringify({ hostParticipantId: currentParticipantId }),
      });
      onNavigateTab('LIVE');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to end trade window');
    } finally {
      setBusy(false);
    }
  };

  const handleVoteEndTrade = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiRequest<{ endedByMajority: boolean; votesCount: number; majorityNeeded: number }>(
        `/rooms/${room.id}/trades/vote-end`,
        {
          method: 'POST',
          body: JSON.stringify({ participantId: currentParticipantId }),
        }
      );
      if (res.endedByMajority) {
        setNotice('Majority vote reached! Trade Window ended — ready for Host to Start Auction.');
        onNavigateTab('LIVE');
      } else {
        setNotice(`Vote recorded (${res.votesCount}/${res.majorityNeeded} needed to end trade).`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Vote failed');
    } finally {
      setBusy(false);
    }
  };

  const handleProposeTrade = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/rooms/${room.id}/trades/propose`, {
        method: 'POST',
        body: JSON.stringify({
          actorParticipantId: currentParticipantId,
          proposerFranchiseCode: proposerCode,
          targetFranchiseCode: targetCode,
          tradeType,
          offeredPlayerId: tradeType === 'PLAYER_SWAP' ? offeredPlayerId : null,
          requestedPlayerId,
          cashAdjustmentCr: Number(cashAdjustmentCr || 0),
        }),
      });
      setNotice(`Trade proposal sent to ${targetCode}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Trade proposal failed');
    } finally {
      setBusy(false);
    }
  };

  const handleRespondTrade = async (tradeId: string, accept: boolean) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/rooms/${room.id}/trades/respond`, {
        method: 'POST',
        body: JSON.stringify({
          actorParticipantId: currentParticipantId,
          tradeId,
          accept,
        }),
      });
      setNotice(accept ? 'Trade accepted and rosters updated!' : 'Trade proposal rejected.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to respond to trade');
    } finally {
      setBusy(false);
    }
  };

  const pct = Math.min(100, Math.round((tradeEndVotes.votesCount / Math.max(1, tradeEndVotes.majorityNeeded)) * 100));

  return (
    <div className="space-y-6">
      {/* Trade Window Banner + Timer + Majority Vote to End */}
      <div className="navy-card-strong rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
              <ArrowLeftRight className="w-6 h-6 text-[#D4AF37]" />
              IPL Player Trading Window
            </h2>
            <span
              className={`px-3 py-0.5 rounded-full text-xs font-extrabold uppercase ${
                isTradingOpen
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                  : 'bg-slate-700 text-slate-300'
              }`}
            >
              {isTradingOpen ? 'OPEN' : 'CLOSED'}
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Propose player swaps or all-cash deals across retained squads. Window ends automatically when timer expires or majority votes to end trade.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isTradingOpen ? (
            <>
              <div
                className={`px-4 py-2 rounded-xl border font-mono-num text-lg font-extrabold flex items-center gap-2 ${
                  secondsLeft <= 15
                    ? 'bg-red-500/20 border-red-400 text-red-300 animate-pulse'
                    : 'bg-[#060D1E] border-[#D4AF37]/50 text-[#F6E27A]'
                }`}
              >
                <Clock className="w-4 h-4" />
                {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
              </div>

              <button
                onClick={handleVoteEndTrade}
                disabled={busy || hasVotedEnd}
                className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 border cursor-pointer transition ${
                  hasVotedEnd
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                    : 'bg-white/10 hover:bg-white/15 border-[#D4AF37]/45 text-[#F6E27A]'
                }`}
              >
                <Vote className="w-4 h-4" />
                {hasVotedEnd
                  ? `Voted End (${tradeEndVotes.votesCount}/${tradeEndVotes.majorityNeeded})`
                  : `Vote End Trade (${tradeEndVotes.votesCount}/${tradeEndVotes.majorityNeeded})`}
              </button>

              {isHost && (
                <button
                  onClick={handleForceEndTrade}
                  disabled={busy}
                  className="px-4 py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 font-bold text-xs cursor-pointer"
                >
                  Force End Trade
                </button>
              )}
            </>
          ) : (
            isHost &&
            canStartOrEnd && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={30}
                  max={900}
                  step={30}
                  value={durationSec}
                  onChange={(e) => setDurationSec(Number(e.target.value))}
                  className="w-20 px-3 py-2 rounded-xl bg-[#060D1E] border border-white/15 font-mono-num text-xs text-white"
                />
                <span className="text-xs text-slate-400">sec</span>
                <button
                  onClick={handleStartTradeWindow}
                  disabled={busy}
                  className="px-5 py-2.5 rounded-xl gold-gradient text-[#060D1E] font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" /> Open Trade Window
                </button>
              </div>
            )
          )}
        </div>
      </div>

      {/* Majority Vote Progress Bar */}
      {isTradingOpen && (
        <div className="navy-card rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300 font-semibold">
              Majority Vote to End Trade Early ({tradeEndVotes.votesCount} of {tradeEndVotes.majorityNeeded} votes needed • {tradeEndVotes.totalEligible} eligible)
            </span>
            <span className="font-mono-num font-bold text-[#F6E27A]">{pct}%</span>
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div className="h-full gold-gradient transition-all duration-300" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-400/40 text-red-200 text-xs flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}
      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {notice}
        </div>
      )}

      {retentions.length === 0 && (
        <div className="p-4 rounded-xl bg-amber-500/15 border border-amber-400/35 text-xs text-amber-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          No retained players are loaded in this room yet. Retain players (or load official retentions) on the Retentions tab first so teams have players to trade.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Propose Trade Form */}
        <form onSubmit={handleProposeTrade} className="lg:col-span-5 navy-card rounded-2xl p-5 space-y-4">
          <h3 className="font-display text-base font-bold text-[#F6E27A]">Propose New Trade</h3>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">From Franchise</label>
              <select
                disabled={!isHost && Boolean(myFranchiseCode)}
                value={proposerCode}
                onChange={(e) => setProposerCode(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#060D1E] border border-white/15 text-xs font-bold text-white disabled:opacity-60"
              >
                {franchises.map((f) => (
                  <option key={f.franchise_code} value={f.franchise_code}>
                    {f.franchise_code} ({formatMoneyCr(f.remaining_purse_cr)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Target Franchise</label>
              <select
                value={targetCode}
                onChange={(e) => setTargetCode(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#060D1E] border border-white/15 text-xs font-bold text-white"
              >
                {franchises
                  .filter((f) => f.franchise_code !== proposerCode)
                  .map((f) => (
                    <option key={f.franchise_code} value={f.franchise_code}>
                      {f.franchise_code} ({formatMoneyCr(f.remaining_purse_cr)})
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTradeType('PLAYER_SWAP')}
              className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                tradeType === 'PLAYER_SWAP'
                  ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F6E27A]'
                  : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              Player Swap
            </button>
            <button
              type="button"
              onClick={() => setTradeType('ALL_CASH')}
              className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                tradeType === 'ALL_CASH'
                  ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F6E27A]'
                  : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              All-Cash Deal
            </button>
          </div>

          {tradeType === 'PLAYER_SWAP' && (
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Player You Offer ({proposerCode})
              </label>
              <select
                value={offeredPlayerId}
                onChange={(e) => setOfferedPlayerId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#060D1E] border border-white/15 text-xs text-white"
              >
                {proposerRoster.length === 0 ? (
                  <option value="">No retained players on {proposerCode}</option>
                ) : (
                  proposerRoster.map((p) => (
                    <option key={p.player_id} value={p.player_id}>
                      {p.name} ({roleLabel(p.playing_role)} • {formatMoneyCr(p.actual_salary_cr)})
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Player Requested ({targetCode})
            </label>
            <select
              value={requestedPlayerId}
              onChange={(e) => setRequestedPlayerId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#060D1E] border border-white/15 text-xs text-white"
            >
              {targetRoster.length === 0 ? (
                <option value="">No retained players on {targetCode}</option>
              ) : (
                targetRoster.map((p) => (
                  <option key={p.player_id} value={p.player_id}>
                    {p.name} ({roleLabel(p.playing_role)} • {formatMoneyCr(p.actual_salary_cr)})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              {tradeType === 'ALL_CASH'
                ? 'Transfer Fee (₹ Cr, 0 = contract salary)'
                : 'Cash Top-Up Paid by Proposer (₹ Cr, optional)'}
            </label>
            <input
              type="number"
              step="0.25"
              value={cashAdjustmentCr}
              onChange={(e) => setCashAdjustmentCr(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#060D1E] border border-white/15 font-mono-num text-xs text-white"
            />
          </div>

          <button
            type="submit"
            disabled={!isTradingOpen || busy || !requestedPlayerId || (tradeType === 'PLAYER_SWAP' && !offeredPlayerId)}
            className="w-full py-3 rounded-xl gold-gradient text-[#060D1E] font-extrabold text-xs flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            Propose Trade
          </button>
        </form>

        {/* Trade Proposals Feed */}
        <div className="lg:col-span-7 navy-card rounded-2xl p-5 space-y-4">
          <h3 className="font-display text-base font-bold text-white">
            Trade Offers & History ({trades.length})
          </h3>

          {trades.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No trade proposals yet. Open the Trade Window and submit a player swap or all-cash offer.
            </div>
          ) : (
            <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
              {trades.map((t) => {
                const canRespond =
                  t.status === 'PENDING' &&
                  isTradingOpen &&
                  (isHost || myFranchiseCode === t.target_franchise_code);
                return (
                  <div
                    key={t.id}
                    className="p-4 rounded-xl bg-[#060D1E]/75 border border-white/10 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-white">
                        <FranchiseBadge code={t.proposer_franchise_code} size="xs" />
                        <span>{t.proposer_franchise_code}</span>
                        <ArrowLeftRight className="w-3.5 h-3.5 text-[#D4AF37]" />
                        <FranchiseBadge code={t.target_franchise_code} size="xs" />
                        <span>{t.target_franchise_code}</span>
                        <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] text-slate-300">
                          {t.trade_type}
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          t.status === 'ACCEPTED'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : t.status === 'PENDING'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>

                    <div className="text-xs text-slate-300">
                      {t.proposer_franchise_code} receives <strong className="text-[#F6E27A]">{t.requested_player_name}</strong>
                      {t.trade_type === 'PLAYER_SWAP' && t.offered_player_name
                        ? ` ↔ ${t.target_franchise_code} receives ${t.offered_player_name}`
                        : ` (All-Cash)`}
                      {t.cash_adjustment_cr !== 0 && ` • Cash: ${formatMoneyCr(t.cash_adjustment_cr)}`}
                    </div>

                    {canRespond && (
                      <div className="flex gap-2 pt-1">
                        <button
                          onClick={() => handleRespondTrade(t.id, true)}
                          disabled={busy}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#060D1E] font-extrabold text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Accept Trade
                        </button>
                        <button
                          onClick={() => handleRespondTrade(t.id, false)}
                          disabled={busy}
                          className="px-3.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-bold text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
