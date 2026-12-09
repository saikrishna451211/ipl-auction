import React, { useState } from 'react';
import { Copy, Check, Bot, Crown, Play, Shield, Users, Sparkles, ArrowLeftRight, Ban } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatMoneyCr, type RoomSnapshot } from '../../types/auction';
import { FranchiseBadge } from '../FranchiseBadge';

interface LobbyPanelProps {
  snapshot: RoomSnapshot;
  currentParticipantId: string;
  isHost: boolean;
  onNavigateTab: (tab: 'LOBBY' | 'TRADING' | 'RETENTION' | 'LIVE' | 'SQUADS' | 'UNSOLD' | 'RESULTS') => void;
}

export const LobbyPanel: React.FC<LobbyPanelProps> = ({
  snapshot,
  currentParticipantId,
  isHost,
  onNavigateTab,
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { room, participants, franchises } = snapshot;
  const joinUrl = `${window.location.origin}/join?code=${room.room_code}`;

  const copyText = (text: string, type: 'code' | 'link') => {
    navigator.clipboard?.writeText(text);
    if (type === 'code') {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } else {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    }
  };

  const handleAssign = async (targetParticipantId: string, franchiseCode: string | null) => {
    setError(null);
    try {
      await apiRequest(`/rooms/${room.id}/assign-franchise`, {
        method: 'POST',
        body: JSON.stringify({
          actorParticipantId: currentParticipantId,
          targetParticipantId,
          franchiseCode: franchiseCode || null,
        }),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Assignment failed');
    }
  };

  const handleInitiateBan = async (targetParticipantId: string) => {
    setError(null);
    try {
      await apiRequest(`/rooms/${room.id}/judiciary/initiate`, {
        method: 'POST',
        body: JSON.stringify({
          hostParticipantId: currentParticipantId,
          targetParticipantId,
        }),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ban initiation failed');
    }
  };

  const handleToggleAi = async (franchiseCode: string, enabled: boolean) => {
    setError(null);
    try {
      await apiRequest(`/rooms/${room.id}/toggle-ai`, {
        method: 'POST',
        body: JSON.stringify({
          hostParticipantId: currentParticipantId,
          franchiseCode,
          enabled,
        }),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle AI');
    }
  };

  const handleOpenTrading = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/rooms/${room.id}/trades/start`, {
        method: 'POST',
        body: JSON.stringify({
          hostParticipantId: currentParticipantId,
          durationSeconds: room.trade_duration_seconds || 120,
        }),
      });
      onNavigateTab('TRADING');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to open Trade Window');
    } finally {
      setBusy(false);
    }
  };

  const handleGoRetention = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/rooms/${room.id}/phase/retention`, {
        method: 'POST',
        body: JSON.stringify({ hostParticipantId: currentParticipantId, durationSeconds: 300 }),
      });
      onNavigateTab('RETENTION');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  };

  const handleStartLive = async () => {
    setBusy(true);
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
      setBusy(false);
    }
  };

  const ownerByFranchise = new Map<string, string>();
  for (const p of participants) {
    if (p.assigned_franchise_code) {
      ownerByFranchise.set(p.assigned_franchise_code, p.display_name);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-400/40 text-red-200 text-xs">
          {error}
        </div>
      )}

      {/* Room Code & Host Launch Controls */}
      <div className="navy-card-strong rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="text-xs uppercase tracking-widest text-[#F6E27A] font-semibold">
            Share Multiplayer Room Code
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="px-4 py-2 rounded-xl bg-[#060D1E] border border-[#D4AF37]/50 font-mono-num text-2xl font-extrabold tracking-[0.25em] text-[#F6E27A]">
              {room.room_code}
            </div>
            <button
              onClick={() => copyText(room.room_code, 'code')}
              className="px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? 'Copied' : 'Copy Code'}
            </button>
            <button
              onClick={() => copyText(joinUrl, 'link')}
              className="px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedLink ? 'Invite Link Copied' : 'Copy Invite Link'}
            </button>
          </div>
          <p className="text-xs text-slate-400">
            IPL {room.season_year} {room.auction_type} • Purse {formatMoneyCr(room.config.basePurseCr)} • Squad{' '}
            {room.config.minSquadSize}–{room.config.maxSquadSize} • Max {room.config.maxOverseas} Overseas •{' '}
            {room.config.rtmEnabled ? `RTM (${room.config.rtmMode})` : 'No RTM'}
          </p>
        </div>

        {isHost && (
          <div className="flex flex-col items-end gap-2">
            {snapshot.readiness && (
              <div
                className={`text-xs font-semibold px-3 py-1 rounded-full border ${
                  snapshot.readiness.allTeamsSelected
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                    : 'bg-amber-500/15 border-amber-400/35 text-amber-200'
                }`}
              >
                Teams Selected: {snapshot.readiness.membersWithTeam}/{snapshot.readiness.connectedCount}{' '}
                {snapshot.readiness.allTeamsSelected ? '• All Ready!' : '• Waiting for members'}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-3">
              {room.status === 'LOBBY' && (
                <button
                  onClick={handleGoRetention}
                  disabled={busy || !snapshot.readiness?.allTeamsSelected}
                  title={
                    snapshot.readiness?.allTeamsSelected
                      ? 'Advance everyone to the 5-minute Retention stage'
                      : 'Wait for all connected members to select a team first'
                  }
                  className="px-5 py-3 rounded-xl gold-gradient text-[#060D1E] font-extrabold text-sm flex items-center gap-2 shadow-lg shadow-[#D4AF37]/20 disabled:opacity-40 cursor-pointer"
                >
                  <Shield className="w-4 h-4" />
                  Allow Retention Page (5:00)
                </button>
              )}
              {(room.status === 'LOBBY' || room.status === 'RETENTION') && (
                <button
                  onClick={handleOpenTrading}
                  disabled={busy}
                  className="px-4 py-3 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/45 text-purple-200 font-bold text-sm flex items-center gap-2 cursor-pointer"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                  Open Trade Window
                </button>
              )}
              {(room.status === 'LOBBY' ||
                room.status === 'RETENTION' ||
                room.status === 'TRADING' ||
                room.status === 'READY_TO_START') && (
                <button
                  onClick={handleStartLive}
                  disabled={busy}
                  className="px-6 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-[#D4AF37]/45 text-[#F6E27A] font-extrabold text-sm flex items-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  {busy ? 'Preparing Lots...' : 'Start Live Auction'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Participants Roster */}
        <div className="lg:col-span-5 navy-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#D4AF37]" />
              Participants ({participants.length})
            </h3>
            <span className="text-[11px] text-slate-400">
              {participants.filter((p) => p.is_connected).length} online
            </span>
          </div>

          <div className="space-y-2.5">
            {participants.map((p) => {
              const canEdit = isHost || p.id === currentParticipantId;
              return (
                <div
                  key={p.id}
                  className="p-3 rounded-xl bg-[#060D1E]/70 border border-white/10 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        p.is_connected ? 'bg-emerald-400' : 'bg-slate-600'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate flex items-center gap-1.5">
                        {p.display_name}
                        {p.role === 'HOST' && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#D4AF37]/20 text-[#F6E27A] text-[10px]">
                            <Crown className="w-2.5 h-2.5" /> HOST
                          </span>
                        )}
                        {p.id === currentParticipantId && (
                          <span className="text-[10px] text-emerald-300">(You)</span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {p.is_connected ? 'Connected' : 'Disconnected (can rejoin)'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      disabled={!canEdit || room.status === 'LIVE' || room.status === 'COMPLETED' || Boolean(p.is_banned)}
                      value={p.assigned_franchise_code || ''}
                      onChange={(e) => handleAssign(p.id, e.target.value || null)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0A142B] border border-white/15 text-xs font-semibold text-white disabled:opacity-60"
                    >
                      <option value="">{p.is_banned ? 'BANNED' : 'Spectator'}</option>
                      {franchises.map((f) => (
                        <option key={f.franchise_code} value={f.franchise_code}>
                          {f.franchise_code}
                        </option>
                      ))}
                    </select>
                    {isHost && p.role !== 'HOST' && !p.is_banned && room.status !== 'JUDICIARY' && (
                      <button
                        onClick={() => handleInitiateBan(p.id)}
                        title="Ban player via Judiciary Room"
                        className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/35 text-rose-300 cursor-pointer"
                      >
                        <Ban className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 10 Franchises Assignment & AI Table */}
        <div className="lg:col-span-7 navy-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#D4AF37]" />
              10 IPL Franchises Control
            </h3>
            <span className="text-[11px] text-slate-400">
              Enable AI auto-bid for unassigned teams if desired
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {franchises.map((f) => {
              const humanOwner = ownerByFranchise.get(f.franchise_code);
              return (
                <div
                  key={f.franchise_code}
                  className="p-3 rounded-xl bg-[#060D1E]/70 border border-white/10 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FranchiseBadge
                      code={f.franchise_code}
                      primaryColor={f.primary_color}
                      secondaryColor={f.secondary_color}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{f.name}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {humanOwner ? (
                          <span className="text-emerald-300 font-medium">Owner: {humanOwner}</span>
                        ) : f.auto_bid_enabled ? (
                          <span className="text-amber-300 font-medium">AI Auto-Bidder Active</span>
                        ) : (
                          <span>Unassigned (Manual/Pass)</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {!humanOwner && isHost && (
                    <button
                      onClick={() => handleToggleAi(f.franchise_code, !f.auto_bid_enabled)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 border cursor-pointer transition ${
                        f.auto_bid_enabled
                          ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                          : 'bg-white/5 border-white/15 text-slate-400 hover:text-white'
                      }`}
                    >
                      <Bot className="w-3.5 h-3.5" />
                      {f.auto_bid_enabled ? 'AI On' : 'AI Off'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
