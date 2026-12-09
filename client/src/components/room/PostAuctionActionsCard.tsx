import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Home, PlusCircle, RefreshCw, ShieldAlert } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { AuctionType, RoomSnapshot, RulesMode } from '../../types/auction';

interface PostAuctionActionsCardProps {
  snapshot: RoomSnapshot;
  currentParticipantId: string;
  isHost: boolean;
}

export const PostAuctionActionsCard: React.FC<PostAuctionActionsCardProps> = ({
  snapshot,
  currentParticipantId,
  isHost,
}) => {
  const navigate = useNavigate();
  const { room } = snapshot;

  const [showSameRoomForm, setShowSameRoomForm] = useState(false);
  const [auctionType, setAuctionType] = useState<AuctionType>(room.auction_type);
  const [seasonYear, setSeasonYear] = useState<number>(room.season_year);
  const [rulesMode, setRulesMode] = useState<RulesMode>(room.rules_mode);
  const [restarting, setRestarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRestartSameRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setRestarting(true);
    setError(null);
    try {
      await apiRequest(`/rooms/${room.id}/restart-same-room`, {
        method: 'POST',
        body: JSON.stringify({
          hostParticipantId: currentParticipantId,
          auctionType,
          seasonYear,
          rulesMode,
        }),
      });
      setShowSameRoomForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start next auction in this room.');
    } finally {
      setRestarting(false);
    }
  };

  return (
    <div className="navy-card rounded-2xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold text-white">What&apos;s Next?</h3>
          <p className="text-xs text-slate-400">
            Continue playing another auction in this same room with your friends, open a new room, or return Home.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => navigate('/')}
            className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" /> Go to Home
          </button>

          <button
            onClick={() => navigate('/create')}
            className="px-4 py-2.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-xs font-bold text-sky-200 flex items-center gap-1.5 cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" /> Next Auction (Different Room)
          </button>

          {isHost && (
            <button
              onClick={() => setShowSameRoomForm((s) => !s)}
              className="px-4 py-2.5 rounded-xl gold-gradient text-[#060D1E] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-lg shadow-[#D4AF37]/20"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Next Auction (Same Room)
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-500/15 border border-red-400/40 text-xs text-red-200 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}

      {isHost && showSameRoomForm && (
        <form
          onSubmit={handleRestartSameRoom}
          className="p-4 rounded-2xl bg-[#060D1E]/85 border border-[#D4AF37]/35 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Auction Type</label>
            <select
              value={auctionType}
              onChange={(e) => setAuctionType(e.target.value as AuctionType)}
              className="w-full px-3 py-2 rounded-xl bg-[#0A142B] border border-white/15 text-xs text-white"
            >
              <option value="MEGA">Mega Auction</option>
              <option value="MINI">Mini Auction</option>
              <option value="CUSTOM">Custom Auction</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">IPL Season</label>
            <select
              value={seasonYear}
              onChange={(e) => setSeasonYear(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-[#0A142B] border border-white/15 text-xs text-white"
            >
              {[2027, 2026, 2025, 2024, 2023, 2022].map((y) => (
                <option key={y} value={y}>
                  IPL {y}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Rules Mode</label>
            <select
              value={rulesMode}
              onChange={(e) => setRulesMode(e.target.value as RulesMode)}
              className="w-full px-3 py-2 rounded-xl bg-[#0A142B] border border-white/15 text-xs text-white"
            >
              <option value="OFFICIAL">Official Rules</option>
              <option value="CUSTOM">Custom Rules</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={restarting}
            className="py-2.5 px-4 rounded-xl gold-gradient text-[#060D1E] font-extrabold text-xs cursor-pointer"
          >
            {restarting ? 'Resetting Room...' : 'Launch Round Now'}
          </button>
        </form>
      )}
    </div>
  );
};
