import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Users,
  ArrowLeftRight,
  Shield,
  Gavel,
  LayoutGrid,
  UserX,
  Trophy,
  Wifi,
  WifiOff,
  KeyRound,
  ArrowRight,
  ListPlus,
  BarChart3,
  Layers,
  Scale,
  Ban,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  apiRequest,
  createAuctionSocket,
  getBrowserSupabase,
  loadRoomSession,
  saveRoomSession,
  type StoredRoomSession,
} from '../lib/api';
import type { RoomChatMessage, RoomSnapshot, RoomStatus } from '../types/auction';
import { LobbyPanel } from '../components/room/LobbyPanel';
import { TradingPanel } from '../components/room/TradingPanel';
import { RetentionPanel } from '../components/room/RetentionPanel';
import { PoolStagePanel } from '../components/room/PoolStagePanel';
import { LiveAuctionStage } from '../components/room/LiveAuctionStage';
import { JudiciaryPanel } from '../components/room/JudiciaryPanel';
import { NominationsPanel } from '../components/room/NominationsPanel';
import { SquadsPanel } from '../components/room/SquadsPanel';
import { PlayingXiAnalyzerPanel } from '../components/room/PlayingXiAnalyzerPanel';
import { UnsoldPanel } from '../components/room/UnsoldPanel';
import { ResultsDashboard } from '../components/room/ResultsDashboard';
import { RoomChatBox } from '../components/room/RoomChatBox';

type RoomTab =
  | 'LOBBY'
  | 'TRADING'
  | 'RETENTION'
  | 'POOL_STAGE'
  | 'LIVE'
  | 'JUDICIARY'
  | 'NOMINATIONS'
  | 'SQUADS'
  | 'ANALYZER'
  | 'UNSOLD'
  | 'RESULTS';

function getVisibleTabs(
  status: RoomStatus,
  isHost: boolean,
  unsoldCount: number
): Array<{ id: RoomTab; label: string; icon: React.ComponentType<{ className?: string }> }> {
  const catalog: Record<RoomTab, { id: RoomTab; label: string; icon: React.ComponentType<{ className?: string }> }> = {
    LOBBY: { id: 'LOBBY', label: isHost ? 'Lobby & Host' : 'Lobby', icon: Users },
    RETENTION: { id: 'RETENTION', label: 'Retentions', icon: Shield },
    TRADING: { id: 'TRADING', label: 'Trade Window', icon: ArrowLeftRight },
    POOL_STAGE: { id: 'POOL_STAGE', label: 'Pool Preview & Vote', icon: Layers },
    LIVE: { id: 'LIVE', label: 'Live Auction', icon: Gavel },
    NOMINATIONS: { id: 'NOMINATIONS', label: 'Nominations', icon: ListPlus },
    JUDICIARY: { id: 'JUDICIARY', label: 'Judiciary Room', icon: Scale },
    SQUADS: { id: 'SQUADS', label: 'Team Squads', icon: LayoutGrid },
    ANALYZER: { id: 'ANALYZER', label: 'Playing XI & Analyzer', icon: BarChart3 },
    UNSOLD: { id: 'UNSOLD', label: `Unsold (${unsoldCount})`, icon: UserX },
    RESULTS: { id: 'RESULTS', label: 'Results & Export', icon: Trophy },
  };

  if (status === 'COMPLETED') {
    const postIds: RoomTab[] = isHost
      ? ['ANALYZER', 'RESULTS', 'SQUADS', 'UNSOLD', 'NOMINATIONS', 'JUDICIARY']
      : ['ANALYZER', 'SQUADS', 'UNSOLD', 'RESULTS'];
    return postIds.map((id) => catalog[id]);
  }

  // Playing XI & Analyzer and Results & Export NEVER show during pre-auction or live auction stages
  if (isHost) {
    const hostIds: RoomTab[] =
      status === 'LOBBY'
        ? ['LOBBY', 'JUDICIARY']
        : status === 'RETENTION'
        ? ['RETENTION', 'LOBBY', 'JUDICIARY']
        : status === 'TRADING'
        ? ['TRADING', 'LOBBY', 'JUDICIARY']
        : status === 'JUDICIARY'
        ? ['JUDICIARY']
        : status === 'POOL_VOTING' || status === 'POOL_PREVIEW'
        ? ['POOL_STAGE', 'NOMINATIONS', 'JUDICIARY', 'SQUADS', 'UNSOLD']
        : status === 'NOMINATIONS' || status === 'NOMINATION_READY'
        ? ['NOMINATIONS', 'LIVE', 'JUDICIARY', 'SQUADS', 'UNSOLD']
        : ['LIVE', 'NOMINATIONS', 'JUDICIARY', 'SQUADS', 'UNSOLD'];
    return hostIds.map((id) => catalog[id]);
  }

  // Non-host players only see their active stage (plus Squads & Unsold during auction time), never Host or passed stages
  const playerIds: RoomTab[] =
    status === 'LOBBY'
      ? ['LOBBY']
      : status === 'RETENTION'
      ? ['RETENTION']
      : status === 'TRADING'
      ? ['TRADING']
      : status === 'JUDICIARY'
      ? ['JUDICIARY']
      : status === 'POOL_VOTING' || status === 'POOL_PREVIEW'
      ? ['POOL_STAGE', 'SQUADS', 'UNSOLD']
      : status === 'NOMINATIONS' || status === 'NOMINATION_READY'
      ? ['NOMINATIONS', 'SQUADS', 'UNSOLD']
      : ['LIVE', 'SQUADS', 'UNSOLD'];

  return playerIds.map((id) => catalog[id]);
}

export const AuctionRoomPage: React.FC = () => {
  const { roomCode = '' } = useParams<{ roomCode: string }>();
  const { user } = useAuth();
  const normalizedCode = roomCode.toUpperCase();

  const [session, setSession] = useState<StoredRoomSession | null>(() =>
    loadRoomSession(normalizedCode)
  );
  const [joinName, setJoinName] = useState(user?.displayName || '');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [activeTab, setActiveTab] = useState<RoomTab>('LOBBY');
  const [selectedSquadCode, setSelectedSquadCode] = useState<string>('CSK');
  const [lastAnnouncement, setLastAnnouncement] = useState<{
    type: string;
    playerName: string;
    franchiseCode?: string | null;
    finalPriceCr?: number;
    method?: string;
  } | null>(null);

  const prevStatusRef = useRef<string | null>(null);

  const syncTabForStatus = (status: string) => {
    if (status === 'LOBBY') setActiveTab('LOBBY');
    else if (status === 'TRADING') setActiveTab('TRADING');
    else if (status === 'RETENTION') setActiveTab('RETENTION');
    else if (status === 'POOL_VOTING' || status === 'POOL_PREVIEW') setActiveTab('POOL_STAGE');
    else if (status === 'JUDICIARY') setActiveTab('JUDICIARY');
    else if (status === 'NOMINATIONS' || status === 'NOMINATION_READY') setActiveTab('NOMINATIONS');
    else if (status === 'READY_TO_START' || status === 'LIVE') setActiveTab('LIVE');
    else if (status === 'COMPLETED') setActiveTab('ANALYZER');
  };

  const refreshSnapshot = async () => {
    try {
      const data = await apiRequest<RoomSnapshot>(`/rooms/${normalizedCode}`);
      setSnapshot(data);
      setError(null);

      // Auto-navigate when room status advances
      if (prevStatusRef.current !== data.room.status) {
        prevStatusRef.current = data.room.status;
        syncTabForStatus(data.room.status);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Room not found.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const existing = loadRoomSession(normalizedCode);
    setSession(existing);
    refreshSnapshot();
  }, [normalizedCode]);

  // Socket.IO & optional Supabase Realtime live synchronization
  useEffect(() => {
    if (!snapshot?.room.id) return;
    const roomId = snapshot.room.id;

    const socket = createAuctionSocket();
    socket.on('connect', () => {
      setConnected(true);
      socket.emit('room:subscribe', {
        roomId,
        participantId: session?.participantId,
      });
    });
    socket.on('disconnect', () => setConnected(false));

    socket.on('room:state', (nextSnapshot: RoomSnapshot) => {
      setSnapshot(nextSnapshot);
      if (prevStatusRef.current !== nextSnapshot.room.status) {
        prevStatusRef.current = nextSnapshot.room.status;
        syncTabForStatus(nextSnapshot.room.status);
      }
    });

    socket.on('lot:resolved', (ev: typeof lastAnnouncement) => {
      setLastAnnouncement(ev);
      setTimeout(() => setLastAnnouncement(null), 3100);
    });

    socket.on('lot:activated', () => {
      setLastAnnouncement(null);
    });

    socket.on('chat:message', (incoming: RoomChatMessage) => {
      setSnapshot((prev) => {
        if (!prev) return prev;
        const existing = prev.chatMessages || [];
        if (existing.some((m) => m.id === incoming.id)) return prev;
        return { ...prev, chatMessages: [...existing, incoming].slice(-80) };
      });
    });

    // Optional Supabase Realtime channel subscription
    const supabase = getBrowserSupabase();
    const channel = supabase
      ? supabase
          .channel(`auction-room-${roomId}`)
          .on('broadcast', { event: 'room_sync' }, () => {
            refreshSnapshot();
          })
          .subscribe()
      : null;

    return () => {
      socket.disconnect();
      if (channel && supabase) {
        supabase.removeChannel(channel);
      }
    };
  }, [snapshot?.room.id, session?.participantId]);

  useEffect(() => {
    if (!snapshot || !session) return;
    const mePart = snapshot.participants.find((p) => p.id === session.participantId);
    if (!mePart) return;
    const hostFlag = mePart.role === 'HOST' || snapshot.room.host_participant_id === mePart.id;
    const allowed = getVisibleTabs(snapshot.room.status, hostFlag, snapshot.unsoldLots.length);
    if (allowed.length > 0 && !allowed.some((t) => t.id === activeTab)) {
      setActiveTab(allowed[0].id);
    }
  }, [snapshot?.room.status, snapshot?.participants, snapshot?.unsoldLots.length, session?.participantId, activeTab]);

  const handleQuickJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinName.trim()) return;
    setJoining(true);
    setJoinError(null);
    try {
      const res = await apiRequest<{
        roomId: string;
        roomCode: string;
        participantId: string;
        sessionToken: string;
        snapshot: RoomSnapshot;
      }>('/rooms/join', {
        method: 'POST',
        body: JSON.stringify({
          roomCode: normalizedCode,
          displayName: joinName.trim(),
        }),
      });
      const nextSession: StoredRoomSession = {
        roomId: res.roomId,
        roomCode: res.roomCode,
        participantId: res.participantId,
        sessionToken: res.sessionToken,
        displayName: joinName.trim(),
      };
      saveRoomSession(nextSession);
      setSession(nextSession);
      setSnapshot(res.snapshot);
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Unable to join');
    } finally {
      setJoining(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-slate-300">
        Connecting to Auction Room <span className="font-mono-num text-[#F6E27A]">{normalizedCode}</span>...
      </div>
    );
  }

  if (error || !snapshot) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="navy-card rounded-2xl p-8 text-center space-y-3">
          <h2 className="font-display text-xl font-bold text-white">Room Unavailable</h2>
          <p className="text-sm text-slate-400">{error || 'Auction room not found.'}</p>
        </div>
      </div>
    );
  }

  // If participant has no session for this room yet, prompt for Display Name right inline
  const me = session
    ? snapshot.participants.find((p) => p.id === session.participantId)
    : undefined;

  if (!session || !me) {
    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="navy-card-strong rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl gold-gradient flex items-center justify-center text-[#060D1E]">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-white">{snapshot.room.title}</h1>
              <p className="text-xs text-slate-400">
                Room Code: <span className="font-mono-num text-[#F6E27A] font-bold">{snapshot.room.room_code}</span>
              </p>
            </div>
          </div>

          {joinError && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-400/40 text-xs text-red-200">
              {joinError}
            </div>
          )}

          <form onSubmit={handleQuickJoin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Enter Display Name to Join (No Login Needed)
              </label>
              <input
                type="text"
                required
                value={joinName}
                onChange={(e) => setJoinName(e.target.value)}
                placeholder="e.g. Rohit_MI"
                className="w-full px-4 py-3 rounded-xl bg-[#060D1E] border border-white/15 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={joining}
              className="w-full py-3 rounded-xl gold-gradient text-[#060D1E] font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {joining ? 'Joining...' : 'Join Auction Room'} <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (me.is_banned) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="navy-card-strong rounded-3xl p-8 text-center space-y-4 border-rose-500/45">
          <Ban className="w-12 h-12 text-rose-400 mx-auto" />
          <h2 className="font-display text-2xl font-bold text-white">Banned from Auction Room</h2>
          <p className="text-sm text-slate-300">
            You were removed from Room <span className="font-mono-num text-[#F6E27A]">{snapshot.room.room_code}</span> following a majority vote in the Judiciary Room.
          </p>
        </div>
      </div>
    );
  }

  const isHost = me.role === 'HOST' || snapshot.room.host_participant_id === me.id;
  const myFranchiseCode = me.assigned_franchise_code;

  const handleLocalChatAppend = (incoming: RoomChatMessage) => {
    setSnapshot((prev) => {
      if (!prev) return prev;
      const existing = prev.chatMessages || [];
      if (existing.some((m) => m.id === incoming.id)) return prev;
      return { ...prev, chatMessages: [...existing, incoming].slice(-80) };
    });
  };

  const tabs = getVisibleTabs(snapshot.room.status, isHost, snapshot.unsoldLots.length);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Room Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
              {snapshot.room.title}
            </h1>
            <span className="px-2.5 py-0.5 rounded-lg bg-[#060D1E] border border-[#D4AF37]/40 font-mono-num text-xs font-bold text-[#F6E27A]">
              {snapshot.room.room_code}
            </span>
          </div>
          <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-3">
            <span>
              You: <strong className="text-white">{me.display_name}</strong> ({me.role})
            </span>
            {myFranchiseCode && (
              <span>
                Franchise: <strong className="text-[#F6E27A]">{myFranchiseCode}</strong>
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              {connected ? (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Live Synced</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-amber-300">Reconnecting...</span>
                </>
              )}
            </span>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'gold-gradient text-[#060D1E] shadow-md'
                    : 'bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active View */}
      {activeTab === 'LOBBY' && (
        <LobbyPanel
          snapshot={snapshot}
          currentParticipantId={me.id}
          isHost={isHost}
          onNavigateTab={setActiveTab}
        />
      )}

      {activeTab === 'TRADING' && (
        <TradingPanel
          snapshot={snapshot}
          currentParticipantId={me.id}
          myFranchiseCode={myFranchiseCode}
          isHost={isHost}
          onNavigateTab={setActiveTab}
        />
      )}

      {activeTab === 'RETENTION' && (
        <RetentionPanel
          snapshot={snapshot}
          currentParticipantId={me.id}
          myFranchiseCode={myFranchiseCode}
          isHost={isHost}
          onNavigateTab={setActiveTab}
        />
      )}

      {activeTab === 'POOL_STAGE' && (
        <PoolStagePanel
          snapshot={snapshot}
          currentParticipantId={me.id}
          isHost={isHost}
        />
      )}

      {activeTab === 'LIVE' &&
        (snapshot.room.status === 'POOL_VOTING' || snapshot.room.status === 'POOL_PREVIEW' ? (
          <PoolStagePanel snapshot={snapshot} currentParticipantId={me.id} isHost={isHost} />
        ) : (
          <LiveAuctionStage
            snapshot={snapshot}
            currentParticipantId={me.id}
            myFranchiseCode={myFranchiseCode}
            isHost={isHost}
            lastAnnouncement={lastAnnouncement}
            onLocalChatAppend={handleLocalChatAppend}
            onSelectFranchiseTab={(code) => {
              setSelectedSquadCode(code);
              setActiveTab('SQUADS');
            }}
          />
        ))}

      {activeTab === 'JUDICIARY' && (
        <JudiciaryPanel snapshot={snapshot} currentParticipantId={me.id} isHost={isHost} />
      )}

      {activeTab === 'NOMINATIONS' && (
        <NominationsPanel
          snapshot={snapshot}
          currentParticipantId={me.id}
          myFranchiseCode={myFranchiseCode}
          isHost={isHost}
        />
      )}

      {activeTab === 'SQUADS' && (
        <SquadsPanel
          snapshot={snapshot}
          selectedFranchiseCode={selectedSquadCode}
          onSelectFranchise={setSelectedSquadCode}
        />
      )}

      {activeTab === 'ANALYZER' && (
        <PlayingXiAnalyzerPanel
          snapshot={snapshot}
          currentParticipantId={me.id}
          myFranchiseCode={myFranchiseCode}
          isHost={isHost}
        />
      )}

      {activeTab === 'UNSOLD' && (
        <UnsoldPanel
          snapshot={snapshot}
          currentParticipantId={me.id}
          isHost={isHost}
          onNavigateTab={setActiveTab}
        />
      )}

      {activeTab === 'RESULTS' && (
        <ResultsDashboard
          snapshot={snapshot}
          currentParticipantId={me.id}
          isHost={isHost}
        />
      )}

      {activeTab !== 'LIVE' && (
        <RoomChatBox
          roomId={snapshot.room.id}
          currentParticipantId={me.id}
          messages={snapshot.chatMessages || []}
          onLocalAppend={handleLocalChatAppend}
        />
      )}
    </div>
  );
};
