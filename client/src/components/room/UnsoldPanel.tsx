import React, { useState } from 'react';
import { RotateCcw, UserX } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatMoneyCr, roleLabel, type RoomSnapshot } from '../../types/auction';

interface UnsoldPanelProps {
  snapshot: RoomSnapshot;
  currentParticipantId: string;
  isHost: boolean;
  onNavigateTab: (tab: 'LOBBY' | 'TRADING' | 'RETENTION' | 'LIVE' | 'SQUADS' | 'UNSOLD' | 'RESULTS') => void;
}

export const UnsoldPanel: React.FC<UnsoldPanelProps> = ({
  snapshot,
  currentParticipantId,
  isHost,
  onNavigateTab,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const toggleSelect = (playerId: string) => {
    setSelectedIds((prev) =>
      prev.includes(playerId) ? prev.filter((id) => id !== playerId) : [...prev, playerId]
    );
  };

  const handleRequeue = async (all: boolean) => {
    setBusy(true);
    setMessage(null);
    try {
      const res = await apiRequest<{ requeuedCount: number }>(
        `/rooms/${snapshot.room.id}/requeue-unsold`,
        {
          method: 'POST',
          body: JSON.stringify({
            hostParticipantId: currentParticipantId,
            playerIds: all ? undefined : selectedIds,
          }),
        }
      );
      setSelectedIds([]);
      setMessage(`Re-queued ${res.requeuedCount} player(s) into the accelerated auction round.`);
      onNavigateTab('LIVE');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Re-queue failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="navy-card rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
            <UserX className="w-5 h-5 text-rose-400" />
            Unsold Players ({snapshot.unsoldLots.length})
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Host can bring unsold players back for an Accelerated Auction Round.
          </p>
        </div>

        {isHost && snapshot.unsoldLots.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {selectedIds.length > 0 && (
              <button
                onClick={() => handleRequeue(false)}
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Re-queue Selected ({selectedIds.length})
              </button>
            )}
            <button
              onClick={() => handleRequeue(true)}
              disabled={busy}
              className="px-4 py-2 rounded-xl gold-gradient text-[#060D1E] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Re-queue All (Accelerated Round)
            </button>
          </div>
        )}
      </div>

      {message && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs text-emerald-200">
          {message}
        </div>
      )}

      {snapshot.unsoldLots.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-400">
          No unsold players yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {snapshot.unsoldLots.map((u) => {
            const checked = selectedIds.includes(u.player_id);
            return (
              <div
                key={u.id}
                onClick={() => isHost && toggleSelect(u.player_id)}
                className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 transition ${
                  isHost ? 'cursor-pointer' : ''
                } ${
                  checked
                    ? 'bg-[#D4AF37]/15 border-[#D4AF37]'
                    : 'bg-[#060D1E]/75 border-white/10 hover:border-white/25'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">{u.name}</div>
                  <div className="text-[11px] text-slate-400">
                    {roleLabel(u.playing_role)} • {u.nationality} • {u.is_capped ? 'Capped' : 'Uncapped'}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono-num text-xs font-bold text-[#F6E27A]">
                    {formatMoneyCr(u.base_price_cr)}
                  </div>
                  <div className="text-[10px] text-rose-300 uppercase font-bold">Unsold</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
