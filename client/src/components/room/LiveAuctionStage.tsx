import React, { useEffect, useState } from 'react';
import {
  Gavel,
  Pause,
  Play,
  SkipForward,
  Clock,
  ShieldAlert,
  Sparkles,
  CheckCircle2,
  XCircle,
  TrendingUp,
  History,
  Plane,
  ListPlus,
  MessageSquare,
  Wallet,
  Ban,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import {
  formatMoneyCr,
  roleLabel,
  type RoomChatMessage,
  type RoomFranchise,
  type RoomSnapshot,
} from '../../types/auction';
import { PlayerAvatar } from '../PlayerAvatar';
import { FranchiseBadge } from '../FranchiseBadge';
import { RoomChatBox } from './RoomChatBox';

interface LiveAuctionStageProps {
  snapshot: RoomSnapshot;
  currentParticipantId: string;
  myFranchiseCode: string | null;
  isHost: boolean;
  lastAnnouncement: {
    type: string;
    playerName: string;
    franchiseCode?: string | null;
    finalPriceCr?: number;
    method?: string;
  } | null;
  onSelectFranchiseTab: (code: string) => void;
  onLocalChatAppend?: (msg: RoomChatMessage) => void;
}

export const LiveAuctionStage: React.FC<LiveAuctionStageProps> = ({
  snapshot,
  currentParticipantId,
  myFranchiseCode,
  isHost,
  lastAnnouncement,
  onSelectFranchiseTab,
  onLocalChatAppend,
}) => {
  const { room, franchises, activeLot, counts, participants } = snapshot;
  const [secondsLeft, setSecondsLeft] = useState<number>(room.config.timerSeconds);
  const [hostProxyFranchise, setHostProxyFranchise] = useState<string>(myFranchiseCode || 'CSK');
  const [rtmHikeInput, setRtmHikeInput] = useState<string>('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [bottomDockView, setBottomDockView] = useState<'CHAT' | 'FRANCHISES'>('CHAT');
  const [banTargetId, setBanTargetId] = useState('');

  // Sync live countdown client-side from authoritative timer_expires_at
  useEffect(() => {
    if (!activeLot?.timer_expires_at || room.status !== 'LIVE') {
      setSecondsLeft(0);
      return;
    }
    const update = () => {
      const diff = Math.max(0, Math.ceil((new Date(activeLot.timer_expires_at!).getTime() - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [activeLot?.timer_expires_at, room.status]);

  useEffect(() => {
    if (activeLot) {
      setRtmHikeInput(String((activeLot.current_bid_cr + 0.5).toFixed(2)));
    }
  }, [activeLot?.id, activeLot?.status, activeLot?.current_bid_cr]);

  const biddingFranchiseCode = myFranchiseCode || (isHost ? hostProxyFranchise : null);
  const myFranchise: RoomFranchise | undefined = franchises.find(
    (f) => f.franchise_code === biddingFranchiseCode
  );
  const highestFranchise = franchises.find(
    (f) => f.franchise_code === activeLot?.highest_bidder_franchise_code
  );

  // Client-side preview of bid eligibility (backend still authoritatively validates inside DB tx)
  const bidEligibility = (() => {
    if (!activeLot || !myFranchise) return { canBid: false, reason: 'No franchise assigned' };
    if (room.status !== 'LIVE') return { canBid: false, reason: 'Auction paused' };
    if (activeLot.status !== 'ACTIVE') return { canBid: false, reason: `Awaiting ${activeLot.status}` };
    if (activeLot.highest_bidder_franchise_code === myFranchise.franchise_code) {
      return { canBid: false, reason: 'You hold the highest bid' };
    }
    if (myFranchise.squad_count >= room.config.maxSquadSize) {
      return { canBid: false, reason: `Squad full (${room.config.maxSquadSize}/${room.config.maxSquadSize})` };
    }
    if (activeLot.is_overseas && myFranchise.overseas_count >= room.config.maxOverseas) {
      return { canBid: false, reason: `Overseas limit reached (${room.config.maxOverseas}/${room.config.maxOverseas})` };
    }
    if (activeLot.next_bid_cr > myFranchise.max_allowed_bid_cr) {
      return {
        canBid: false,
        reason: `Max legal bid is ${formatMoneyCr(myFranchise.max_allowed_bid_cr)} (must reserve ${formatMoneyCr(
          myFranchise.reserved_budget_cr
        )} for ${myFranchise.remaining_mandatory_slots} mandatory slots)`,
      };
    }
    return { canBid: true, reason: '' };
  })();

  const handlePlaceBid = async () => {
    if (!biddingFranchiseCode || !activeLot) return;
    setActionError(null);
    setSubmitting(true);
    try {
      await apiRequest(`/rooms/${room.id}/bid`, {
        method: 'POST',
        body: JSON.stringify({
          participantId: currentParticipantId,
          franchiseCode: biddingFranchiseCode,
          bidAmountCr: activeLot.next_bid_cr,
        }),
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Bid rejected');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCallNominations = async () => {
    setActionError(null);
    try {
      await apiRequest(`/rooms/${room.id}/nominations/open`, {
        method: 'POST',
        body: JSON.stringify({ hostParticipantId: currentParticipantId, durationSeconds: 360 }),
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to call nominations');
    }
  };

  const handleNextLot = async () => {
    setActionError(null);
    try {
      await apiRequest(`/rooms/${room.id}/next-lot`, {
        method: 'POST',
        body: JSON.stringify({ hostParticipantId: currentParticipantId }),
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to advance');
    }
  };

  const handlePauseToggle = async () => {
    setActionError(null);
    try {
      await apiRequest(`/rooms/${room.id}/pause`, {
        method: 'POST',
        body: JSON.stringify({
          hostParticipantId: currentParticipantId,
          pause: room.status === 'LIVE',
        }),
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Pause toggle failed');
    }
  };

  const handleEndAuction = async () => {
    setActionError(null);
    try {
      await apiRequest(`/rooms/${room.id}/end-auction`, {
        method: 'POST',
        body: JSON.stringify({ hostParticipantId: currentParticipantId }),
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to end auction');
    }
  };

  const handleStartFromReady = async () => {
    setActionError(null);
    setSubmitting(true);
    try {
      await apiRequest(`/rooms/${room.id}/start`, {
        method: 'POST',
        body: JSON.stringify({ hostParticipantId: currentParticipantId }),
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to start auction');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRtmDecision = async (invokeRtm: boolean) => {
    if (!activeLot?.rtm_eligible_franchise_code) return;
    setActionError(null);
    setSubmitting(true);
    try {
      await apiRequest(`/rooms/${room.id}/rtm/decision`, {
        method: 'POST',
        body: JSON.stringify({
          participantId: currentParticipantId,
          franchiseCode: activeLot.rtm_eligible_franchise_code,
          invokeRtm,
        }),
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'RTM decision failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRtmCounterBid = async (raise: boolean) => {
    if (!activeLot?.highest_bidder_franchise_code) return;
    setActionError(null);
    setSubmitting(true);
    try {
      await apiRequest(`/rooms/${room.id}/rtm/counter-bid`, {
        method: 'POST',
        body: JSON.stringify({
          participantId: currentParticipantId,
          franchiseCode: activeLot.highest_bidder_franchise_code,
          raisedBidCr: raise ? Number(rtmHikeInput) : null,
        }),
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'RTM hike failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRtmFinalMatch = async (acceptMatch: boolean) => {
    if (!activeLot?.rtm_eligible_franchise_code) return;
    setActionError(null);
    setSubmitting(true);
    try {
      await apiRequest(`/rooms/${room.id}/rtm/final-match`, {
        method: 'POST',
        body: JSON.stringify({
          participantId: currentParticipantId,
          franchiseCode: activeLot.rtm_eligible_franchise_code,
          acceptMatch,
        }),
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'RTM match failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBanPlayer = async () => {
    if (!banTargetId) return;
    setActionError(null);
    try {
      await apiRequest(`/rooms/${room.id}/judiciary/initiate`, {
        method: 'POST',
        body: JSON.stringify({
          hostParticipantId: currentParticipantId,
          targetParticipantId: banTargetId,
        }),
      });
      setBanTargetId('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Ban initiation failed');
    }
  };

  const bannableParticipants = participants.filter((p) => p.role !== 'HOST' && !p.is_banned);

  const canActFor = (targetFranchise: string | null) =>
    Boolean(targetFranchise && (isHost || myFranchiseCode === targetFranchise));

  return (
    <div className="space-y-5">
      {/* Top Status & Host Controls */}
      <div className="navy-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span
            className={`px-3 py-1 rounded-full font-extrabold uppercase tracking-wider ${
              room.status === 'LIVE'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                : room.status === 'PAUSED'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                : 'bg-slate-700 text-slate-200'
            }`}
          >
            ● {room.status}
          </span>
          <span className="text-slate-300">
            Sold: <strong className="text-emerald-300">{counts.SOLD || 0}</strong>
          </span>
          <span className="text-slate-300">
            Unsold: <strong className="text-rose-300">{counts.UNSOLD || 0}</strong>
          </span>
          <span className="text-slate-300">
            Queued: <strong className="text-[#F6E27A]">{counts.QUEUED || 0}</strong>
          </span>
        </div>

        {isHost && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handlePauseToggle}
              className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
            >
              {room.status === 'LIVE' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {room.status === 'LIVE' ? 'Pause' : 'Resume'}
            </button>
            <button
              onClick={handleNextLot}
              className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5" /> Next Player
            </button>
            <button
              onClick={handleCallNominations}
              className="px-3.5 py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/40 text-xs font-bold text-purple-200 flex items-center gap-1.5 cursor-pointer"
            >
              <ListPlus className="w-3.5 h-3.5" /> Call Nominations (6:00)
            </button>
            <span className="px-2.5 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-400/25 text-[11px] font-semibold text-emerald-300">
              Auto-Hammer on 0s
            </span>
            {(room.status === 'LIVE' || room.status === 'PAUSED') && (
              <button
                onClick={handleEndAuction}
                className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-xs font-bold text-rose-200 cursor-pointer"
              >
                End Stage
              </button>
            )}
            {bannableParticipants.length > 0 && room.status !== 'JUDICIARY' && (
              <div className="flex items-center gap-1.5">
                <select
                  value={banTargetId}
                  onChange={(e) => setBanTargetId(e.target.value)}
                  className="px-2.5 py-2 rounded-xl bg-[#060D1E] border border-rose-400/35 text-xs text-slate-200"
                >
                  <option value="">Ban Player...</option>
                  {bannableParticipants.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.display_name} {p.assigned_franchise_code ? `(${p.assigned_franchise_code})` : ''}
                    </option>
                  ))}
                </select>
                <button
                  onClick={handleBanPlayer}
                  disabled={!banTargetId}
                  title="Send player to Judiciary Room (pauses auction)"
                  className="px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/45 text-xs font-bold text-rose-200 flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <Ban className="w-3.5 h-3.5" /> Judiciary
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {actionError && (
        <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-400/40 text-red-200 text-xs flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" /> {actionError}
        </div>
      )}

      {/* Main Arena Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Center Player & Bidding Stage */}
        <div className="lg:col-span-8 space-y-5">
          {!activeLot ? (
            <div className="navy-card-strong rounded-3xl p-10 text-center space-y-4">
              <Sparkles className="w-10 h-10 text-[#D4AF37] mx-auto" />
              <h3 className="font-display text-2xl font-bold text-white">
                {room.status === 'COMPLETED'
                  ? 'Auction Concluded!'
                  : room.status === 'READY_TO_START'
                  ? 'Trade Window Closed — Ready to Start Auction'
                  : 'Waiting for Auction to Start'}
              </h3>
              <p className="text-sm text-slate-400">
                {room.status === 'COMPLETED'
                  ? 'Explore team squads, unsold accelerated re-auction options, or download CSV/PDF reports.'
                  : room.status === 'READY_TO_START'
                  ? 'All pre-auction retentions and trades are locked. The auction begins as soon as the Host clicks Start Auction.'
                  : 'The host can start the live auction from the Lobby or Retention Desk.'}
              </p>
              {isHost && room.status !== 'COMPLETED' && (
                <button
                  onClick={handleStartFromReady}
                  disabled={submitting}
                  className="mx-auto px-7 py-3.5 rounded-xl gold-gradient text-[#060D1E] font-extrabold text-sm flex items-center gap-2 shadow-xl shadow-[#D4AF37]/25 cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  {submitting ? 'Starting Auction...' : 'Start Auction Now'}
                </button>
              )}
            </div>
          ) : (
            <div className="navy-card-strong rounded-3xl p-5 sm:p-7 relative overflow-hidden space-y-6">
              {/* SOLD / UNSOLD Broadcast Stamp Overlay */}
              {lastAnnouncement && (lastAnnouncement.type === 'SOLD' || lastAnnouncement.type === 'UNSOLD') && (
                <div className="absolute inset-0 z-30 bg-[#060D1E]/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
                  <div
                    className={`animate-stamp px-8 py-4 rounded-2xl border-4 font-display text-4xl sm:text-5xl font-extrabold tracking-widest shadow-2xl ${
                      lastAnnouncement.type === 'SOLD'
                        ? 'border-emerald-400 text-emerald-300 bg-emerald-500/20'
                        : 'border-rose-400 text-rose-300 bg-rose-500/20'
                    }`}
                  >
                    {lastAnnouncement.type === 'SOLD' ? 'SOLD!' : 'UNSOLD'}
                  </div>
                  <div className="mt-4 text-xl font-bold text-white">{lastAnnouncement.playerName}</div>
                  {lastAnnouncement.type === 'SOLD' && (
                    <div className="mt-1 text-lg font-mono-num font-bold text-[#F6E27A]">
                      {lastAnnouncement.franchiseCode} • {formatMoneyCr(lastAnnouncement.finalPriceCr)} ({lastAnnouncement.method})
                    </div>
                  )}
                </div>
              )}

              {/* Set Tag & Timer */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#F6E27A] text-xs font-bold uppercase tracking-wider">
                    Lot #{activeLot.lot_order} • {activeLot.auction_set.replace(/_/g, ' ')}
                  </span>
                  {activeLot.auction_set === 'NOMINATED_SPECIAL' && (
                    <span className="px-2.5 py-1 rounded-full bg-purple-500/25 border border-purple-400/45 text-purple-200 text-xs font-extrabold uppercase tracking-wider">
                      Special Nominated Slot
                    </span>
                  )}
                  {activeLot.is_overseas && (
                    <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-200 text-xs font-semibold flex items-center gap-1">
                      <Plane className="w-3 h-3" /> Overseas
                    </span>
                  )}
                </div>

                <div
                  className={`flex items-center gap-2 px-4 py-1.5 rounded-xl border font-mono-num text-lg font-extrabold ${
                    secondsLeft <= 5 && room.status === 'LIVE'
                      ? 'bg-red-500/20 border-red-400 text-red-300 animate-pulse'
                      : 'bg-[#060D1E] border-[#D4AF37]/40 text-[#F6E27A]'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                  {room.status === 'PAUSED' ? 'PAUSED' : `${secondsLeft}s`}
                </div>
              </div>

              {/* Player Profile Spotlight */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
                <PlayerAvatar
                  name={activeLot.name}
                  photoUrl={activeLot.photo_url}
                  role={activeLot.playing_role}
                  nationality={activeLot.nationality}
                  previousFranchise={activeLot.previous_franchise_code}
                  size="lg"
                />

                <div className="flex-1 space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                      {activeLot.name}
                    </h2>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        activeLot.is_capped
                          ? 'bg-sky-500/15 text-sky-300 border border-sky-400/30'
                          : 'bg-purple-500/15 text-purple-300 border border-purple-400/30'
                      }`}
                    >
                      {activeLot.is_capped ? 'Capped' : 'Uncapped'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-slate-300">
                    <span>{activeLot.nationality}</span>
                    <span>•</span>
                    <span className="font-semibold text-[#F6E27A]">{roleLabel(activeLot.playing_role)}</span>
                    {activeLot.batting_style && (
                      <>
                        <span>•</span>
                        <span>{activeLot.batting_style}</span>
                      </>
                    )}
                    {activeLot.bowling_style && activeLot.bowling_style !== 'None' && (
                      <>
                        <span>•</span>
                        <span>{activeLot.bowling_style}</span>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {activeLot.previous_franchise_code && (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-xs text-slate-300">
                        <span>Prev Franchise:</span>
                        <FranchiseBadge code={activeLot.previous_franchise_code} size="xs" />
                        <strong>{activeLot.previous_franchise_code}</strong>
                      </div>
                    )}
                    {activeLot.history.slice(0, 2).map((h) => (
                      <span
                        key={h.id}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px] text-slate-400"
                      >
                        <History className="w-3 h-3 text-[#D4AF37]" />
                        {h.season_year}:{' '}
                        {h.acquisition_type === 'UNSOLD'
                          ? 'Unsold'
                          : `${h.franchise_code} (${formatMoneyCr(h.final_price_cr)})`}
                      </span>
                    ))}
                  </div>

                  {/* Verified Player Career Stats Strip */}
                  {(activeLot.stats_json?.t20 || activeLot.stats_json?.t20i) && (
                    <div className="mt-2 grid grid-cols-3 sm:grid-cols-6 gap-2 p-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-[11px]">
                      {(() => {
                        const s = activeLot.stats_json?.t20 || activeLot.stats_json?.t20i!;
                        const fmt = activeLot.stats_json?.t20 ? 'T20' : 'T20I';
                        return (
                          <>
                            <div>
                              <div className="text-[10px] text-slate-400">{fmt} Matches</div>
                              <div className="font-mono-num font-bold text-white">{s.matches || '—'}</div>
                            </div>
                            <div>
                              <div className="text-[10px] text-slate-400">Runs</div>
                              <div className="font-mono-num font-bold text-[#F6E27A]">{s.runs || '—'}</div>
                            </div>
                            <div>
                              <div className="text-[10px] text-slate-400">Bat Avg / HS</div>
                              <div className="font-mono-num font-bold text-slate-200">
                                {s.batAvg || '—'} {s.topScore ? `(${s.topScore})` : ''}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-slate-400">100s/50s</div>
                              <div className="font-mono-num font-bold text-slate-200">{s.hundredsFifties || '—'}</div>
                            </div>
                            <div>
                              <div className="text-[10px] text-slate-400">Wickets</div>
                              <div className="font-mono-num font-bold text-emerald-300">{s.wickets || '—'}</div>
                            </div>
                            <div>
                              <div className="text-[10px] text-slate-400">Best / Avg</div>
                              <div className="font-mono-num font-bold text-slate-200">
                                {s.bestBowling || '—'} {s.bowlAvg ? `(${s.bowlAvg})` : ''}
                              </div>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  )}
                </div>
              </div>

              {/* Current Bid & Highest Bidder Display */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-[#060D1E]/90 border border-[#D4AF37]/30">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">Base Price</div>
                  <div className="font-mono-num text-xl font-bold text-slate-200 mt-1">
                    {formatMoneyCr(activeLot.base_price_cr)}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">
                    {activeLot.highest_bidder_franchise_code ? 'Current Highest Bid' : 'Opening Bid'}
                  </div>
                  <div className="font-mono-num text-3xl font-extrabold gold-text mt-0.5">
                    {activeLot.highest_bidder_franchise_code
                      ? formatMoneyCr(activeLot.current_bid_cr)
                      : formatMoneyCr(activeLot.base_price_cr)}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">Highest Bidder</div>
                  {highestFranchise ? (
                    <div className="flex items-center gap-2.5 mt-1">
                      <FranchiseBadge
                        code={highestFranchise.franchise_code}
                        primaryColor={highestFranchise.primary_color}
                        secondaryColor={highestFranchise.secondary_color}
                        size="sm"
                      />
                      <div>
                        <div className="text-sm font-extrabold text-white">{highestFranchise.franchise_code}</div>
                        <div className="text-[11px] text-slate-400 truncate">{highestFranchise.name}</div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-sm font-semibold text-slate-500 mt-1.5">No bids yet</div>
                  )}
                </div>
              </div>

              {/* RTM Interactive Stage OR Standard Bidding Controls */}
              {activeLot.status === 'RTM_DECISION' && (
                <div className="p-5 rounded-2xl bg-purple-950/40 border border-purple-400/50 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-extrabold text-purple-200 uppercase tracking-wider">
                      Right to Match (RTM) Opportunity — {activeLot.rtm_eligible_franchise_code}
                    </div>
                    <span className="font-mono-num text-xs text-purple-300">
                      Current Bid: {formatMoneyCr(activeLot.current_bid_cr)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">
                    {activeLot.rtm_eligible_franchise_code} can invoke an RTM card.{' '}
                    {room.config.rtmMode === 'IPL_2025_HIKE'
                      ? `Under IPL ${room.season_year} rules, ${activeLot.highest_bidder_franchise_code} will then get one final chance to raise their bid.`
                      : 'Invoking RTM immediately matches the highest bid.'}
                  </p>
                  {canActFor(activeLot.rtm_eligible_franchise_code) ? (
                    <div className="flex flex-wrap gap-3">
                      <button
                        onClick={() => handleRtmDecision(true)}
                        disabled={submitting}
                        className="px-5 py-2.5 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Invoke RTM Card
                      </button>
                      <button
                        onClick={() => handleRtmDecision(false)}
                        disabled={submitting}
                        className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <XCircle className="w-4 h-4" /> Decline RTM
                      </button>
                    </div>
                  ) : (
                    <div className="text-xs text-purple-300 italic">
                      Waiting for {activeLot.rtm_eligible_franchise_code} to decide...
                    </div>
                  )}
                </div>
              )}

              {activeLot.status === 'RTM_COUNTER_BID' && (
                <div className="p-5 rounded-2xl bg-amber-950/40 border border-amber-400/50 space-y-3">
                  <div className="text-sm font-extrabold text-amber-200 uppercase tracking-wider">
                    2025 RTM Final Raise Opportunity — {activeLot.highest_bidder_franchise_code}
                  </div>
                  <p className="text-xs text-slate-300">
                    {activeLot.rtm_eligible_franchise_code} invoked RTM! {activeLot.highest_bidder_franchise_code} may
                    submit ONE final higher bid, or keep the current bid at {formatMoneyCr(activeLot.current_bid_cr)}.
                  </p>
                  {canActFor(activeLot.highest_bidder_franchise_code) ? (
                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        type="number"
                        step="0.25"
                        min={activeLot.current_bid_cr + 0.25}
                        value={rtmHikeInput}
                        onChange={(e) => setRtmHikeInput(e.target.value)}
                        className="w-28 px-3 py-2 rounded-xl bg-[#060D1E] border border-amber-400/40 font-mono-num text-sm font-bold text-white"
                      />
                      <button
                        onClick={() => handleRtmCounterBid(true)}
                        disabled={submitting}
                        className="px-5 py-2.5 rounded-xl gold-gradient text-[#060D1E] font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <TrendingUp className="w-4 h-4" /> Raise Bid to ₹{rtmHikeInput} Cr
                      </button>
                      <button
                        onClick={() => handleRtmCounterBid(false)}
                        disabled={submitting}
                        className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 font-bold text-xs cursor-pointer"
                      >
                        Keep {formatMoneyCr(activeLot.current_bid_cr)}
                      </button>
                    </div>
                  ) : (
                    <div className="text-xs text-amber-300 italic">
                      Waiting for {activeLot.highest_bidder_franchise_code} to submit final hike...
                    </div>
                  )}
                </div>
              )}

              {activeLot.status === 'RTM_FINAL_MATCH' && (
                <div className="p-5 rounded-2xl bg-purple-950/40 border border-purple-400/50 space-y-3">
                  <div className="text-sm font-extrabold text-purple-200 uppercase tracking-wider">
                    Final RTM Match Decision — {activeLot.rtm_eligible_franchise_code}
                  </div>
                  <p className="text-xs text-slate-300">
                    {activeLot.highest_bidder_franchise_code} set the final price at{' '}
                    <strong className="text-[#F6E27A]">
                      {formatMoneyCr(activeLot.rtm_counter_bid_cr ?? activeLot.current_bid_cr)}
                    </strong>
                    . Does {activeLot.rtm_eligible_franchise_code} match it?
                  </p>
                  {canActFor(activeLot.rtm_eligible_franchise_code) ? (
                    <div className="flex flex-wrap gap-3">
                      <button
                        onClick={() => handleRtmFinalMatch(true)}
                        disabled={submitting}
                        className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#060D1E] font-extrabold text-xs cursor-pointer"
                      >
                        Match {formatMoneyCr(activeLot.rtm_counter_bid_cr ?? activeLot.current_bid_cr)} (RTM)
                      </button>
                      <button
                        onClick={() => handleRtmFinalMatch(false)}
                        disabled={submitting}
                        className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 font-bold text-xs cursor-pointer"
                      >
                        Walk Away
                      </button>
                    </div>
                  ) : (
                    <div className="text-xs text-purple-300 italic">
                      Waiting for {activeLot.rtm_eligible_franchise_code} to match or walk away...
                    </div>
                  )}
                </div>
              )}

              {activeLot.status === 'ACTIVE' && (
                <div className="space-y-3">
                  {isHost && !myFranchiseCode && (
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                      <span>Host Proxy Bid Team:</span>
                      <select
                        value={hostProxyFranchise}
                        onChange={(e) => setHostProxyFranchise(e.target.value)}
                        className="px-3 py-1.5 rounded-lg bg-[#060D1E] border border-white/15 text-xs font-bold text-[#F6E27A]"
                      >
                        {franchises.map((f) => (
                          <option key={f.franchise_code} value={f.franchise_code}>
                            {f.franchise_code} ({formatMoneyCr(f.remaining_purse_cr)})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {myFranchise ? (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-4 rounded-2xl bg-white/[0.04] border border-white/10">
                      <div className="space-y-1 text-xs">
                        <div className="font-bold text-white flex items-center gap-2">
                          <FranchiseBadge
                            code={myFranchise.franchise_code}
                            primaryColor={myFranchise.primary_color}
                            secondaryColor={myFranchise.secondary_color}
                            size="xs"
                          />
                          {myFranchise.name}
                        </div>
                        <div className="text-slate-400">
                          Purse: <strong className="text-emerald-300">{formatMoneyCr(myFranchise.remaining_purse_cr)}</strong> •
                          Max Legal Bid: <strong className="text-[#F6E27A]">{formatMoneyCr(myFranchise.max_allowed_bid_cr)}</strong> •
                          Squad: <strong>{myFranchise.squad_count}/{room.config.maxSquadSize}</strong> •
                          OS: <strong>{myFranchise.overseas_count}/{room.config.maxOverseas}</strong>
                        </div>
                        {!bidEligibility.canBid && (
                          <div className="text-amber-300 font-medium">{bidEligibility.reason}</div>
                        )}
                      </div>

                      <button
                        onClick={handlePlaceBid}
                        disabled={!bidEligibility.canBid || submitting}
                        className="px-7 py-4 rounded-2xl gold-gradient text-[#060D1E] font-extrabold text-base flex items-center justify-center gap-2 shadow-xl shadow-[#D4AF37]/25 hover:brightness-110 disabled:opacity-35 disabled:cursor-not-allowed transition cursor-pointer shrink-0"
                      >
                        <Gavel className="w-5 h-5" />
                        {activeLot.highest_bidder_franchise_code ? 'Raise Bid' : 'Open Bid'} •{' '}
                        <span className="font-mono-num">{formatMoneyCr(activeLot.next_bid_cr)}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-white/5 text-xs text-slate-400 text-center">
                      Spectator Mode — Ask the host in Lobby to assign you an IPL franchise to place bids.
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Live Bidding History + Bottom Sub-Part (Room Chat <-> All 10 Franchises) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="navy-card rounded-2xl p-4 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#F6E27A]">Live Bidding History</h3>
            <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
              {!activeLot || activeLot.bids.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500">No bids placed on current lot yet.</div>
              ) : (
                activeLot.bids.map((b) => (
                  <div
                    key={b.id}
                    className="px-3 py-2 rounded-xl bg-[#060D1E]/75 border border-white/10 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <FranchiseBadge code={b.franchise_code} size="xs" />
                      <div>
                        <span className="font-bold text-white">{b.franchise_code}</span>
                        <span className="text-[10px] text-slate-400 ml-1.5">{b.bid_type}</span>
                      </div>
                    </div>
                    <span className="font-mono-num font-bold text-[#F6E27A]">
                      {formatMoneyCr(b.bid_amount_cr)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Sub-part below Live Bidding History: toggled between Room Chat & All 10 Franchises */}
          {bottomDockView === 'CHAT' ? (
            <RoomChatBox
              embedded
              roomId={room.id}
              currentParticipantId={currentParticipantId}
              messages={snapshot.chatMessages || []}
              onLocalAppend={onLocalChatAppend}
            />
          ) : (
            <div className="navy-card rounded-2xl p-4 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-[#F6E27A]">
                All 10 Franchise Purse Balances & Squad Slots (Click any team for full squad)
              </div>
              <div className="grid grid-cols-2 gap-2.5 max-h-[310px] overflow-y-auto pr-1">
                {franchises.map((f) => {
                  const isMine = f.franchise_code === myFranchiseCode;
                  const isLeader = f.franchise_code === activeLot?.highest_bidder_franchise_code;
                  return (
                    <button
                      key={f.franchise_code}
                      onClick={() => onSelectFranchiseTab(f.franchise_code)}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                        isLeader
                          ? 'bg-[#D4AF37]/20 border-[#D4AF37] shadow-lg shadow-[#D4AF37]/15'
                          : isMine
                          ? 'bg-emerald-500/10 border-emerald-400/50'
                          : 'bg-[#060D1E]/75 border-white/10 hover:border-[#D4AF37]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <FranchiseBadge
                            code={f.franchise_code}
                            primaryColor={f.primary_color}
                            secondaryColor={f.secondary_color}
                            size="xs"
                          />
                          <span className="font-bold text-xs text-white">{f.franchise_code}</span>
                        </div>
                        {f.auto_bid_enabled && (
                          <span className="text-[9px] px-1 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                            AI
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 font-mono-num text-xs font-extrabold text-emerald-300">
                        {formatMoneyCr(f.remaining_purse_cr)}
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
                        <span>
                          {f.squad_count}/{room.config.maxSquadSize}
                        </span>
                        <span>
                          OS {f.overseas_count}/{room.config.maxOverseas}
                        </span>
                        {room.config.rtmEnabled && <span>RTM {f.rtm_cards_remaining}</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Bottom Icon Toggle Bar */}
          <div className="p-1.5 rounded-2xl bg-[#060D1E] border border-white/15 grid grid-cols-2 gap-1.5">
            <button
              onClick={() => setBottomDockView('CHAT')}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                bottomDockView === 'CHAT'
                  ? 'gold-gradient text-[#060D1E]'
                  : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Room Chat
            </button>
            <button
              onClick={() => setBottomDockView('FRANCHISES')}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                bottomDockView === 'FRANCHISES'
                  ? 'gold-gradient text-[#060D1E]'
                  : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              <Wallet className="w-3.5 h-3.5" />
              10 Franchises Purse
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
