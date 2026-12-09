import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Users, ArrowRight, ShieldAlert, KeyRound } from 'lucide-react';
import { apiRequest, loadRoomSession, saveRoomSession } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export const JoinAuctionPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [roomCode, setRoomCode] = useState(searchParams.get('code')?.toUpperCase() || '');
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const code = roomCode.trim().toUpperCase();
    if (code.length >= 4) {
      const existing = loadRoomSession(code);
      if (existing && !displayName) {
        setDisplayName(existing.displayName);
      }
    }
  }, [roomCode]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const code = roomCode.trim().toUpperCase();
    if (!code || !displayName.trim()) {
      setError('Enter both the Room Code and your Display Name.');
      return;
    }

    setLoading(true);
    try {
      const existing = loadRoomSession(code);
      const res = await apiRequest<{
        roomId: string;
        roomCode: string;
        participantId: string;
        sessionToken: string;
      }>('/rooms/join', {
        method: 'POST',
        body: JSON.stringify({
          roomCode: code,
          displayName: displayName.trim(),
          sessionToken: existing?.sessionToken || null,
        }),
      });

      saveRoomSession({
        roomId: res.roomId,
        roomCode: res.roomCode,
        participantId: res.participantId,
        sessionToken: res.sessionToken,
        displayName: displayName.trim(),
      });

      navigate(`/room/${res.roomCode}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to join room.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <div className="navy-card-strong rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl gold-gradient flex items-center justify-center text-[#060D1E]">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-white">Join Auction Room</h1>
            <p className="text-xs text-slate-400">No login, email, password, or registration required.</p>
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-400/40 text-red-200 text-sm flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        <form onSubmit={handleJoin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Room Code</label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#D4AF37] absolute left-3.5 top-3.5" />
              <input
                type="text"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="e.g. X7K9P2"
                maxLength={12}
                required
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#060D1E] border border-white/15 font-mono-num uppercase tracking-[0.2em] text-lg font-bold text-[#F6E27A] focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Your Display Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Virat_RCB"
              maxLength={60}
              required
              className="w-full px-4 py-3 rounded-xl bg-[#060D1E] border border-white/15 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl gold-gradient text-[#060D1E] font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#D4AF37]/20 hover:brightness-110 transition cursor-pointer"
          >
            {loading ? 'Connecting...' : 'Enter Auction Lobby'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
