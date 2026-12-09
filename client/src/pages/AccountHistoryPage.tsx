import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Calendar, History, PlusCircle, Trophy, Users } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatMoneyCr, type UserAuctionHistoryItem } from '../types/auction';
import { FranchiseBadge } from '../components/FranchiseBadge';

export const AccountHistoryPage: React.FC = () => {
  const { user } = useAuth();
  const [history, setHistory] = useState<UserAuctionHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ history: UserAuctionHistoryItem[] }>('/users/me/history')
      .then((d) => setHistory(d.history))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load history'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="navy-card-strong rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#F6E27A] text-xs font-bold uppercase tracking-wider mb-2">
            <History className="w-3.5 h-3.5" /> Account Archive (Max Last 25 Auctions)
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
            {user?.displayName}&apos;s Auction History
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Signed in as {user?.email} • Automatically maintains your 25 most recent completed IPL auctions.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/create"
            className="px-4 py-2.5 rounded-xl gold-gradient text-[#060D1E] text-xs font-extrabold flex items-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" /> New Auction
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/15 border border-red-400/40 text-xs text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="navy-card rounded-2xl p-10 text-center text-sm text-slate-400">
          Loading your last 25 auctions...
        </div>
      ) : history.length === 0 ? (
        <div className="navy-card rounded-2xl p-12 text-center space-y-3">
          <Trophy className="w-10 h-10 text-[#D4AF37]/60 mx-auto" />
          <h2 className="font-display text-lg font-bold text-white">No Completed Auctions Yet</h2>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Finish any auction (or conclude a stage) to record your final leaderboard rank, squad rating, Playing XI rating, and acquired players here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {history.map((h) => (
            <div key={h.id} className="navy-card rounded-2xl p-5 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center font-display font-extrabold text-sm ${
                      h.final_rank === 1
                        ? 'gold-gradient text-[#060D1E]'
                        : h.final_rank && h.final_rank <= 3
                        ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300'
                        : 'bg-white/5 border border-white/10 text-slate-300'
                    }`}
                  >
                    {h.final_rank ? `#${h.final_rank}` : '—'}
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-base font-bold text-white">{h.room_title}</span>
                      <span className="px-2 py-0.5 rounded bg-[#060D1E] border border-[#D4AF37]/30 font-mono-num text-[11px] text-[#F6E27A]">
                        {h.room_code} • R{h.auction_round_number}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        IPL {h.season_year} {h.auction_type}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 flex items-center gap-3 mt-0.5">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> {new Date(h.completed_at).toLocaleString()}
                      </span>
                      {h.franchise_code && (
                        <span className="inline-flex items-center gap-1 text-slate-200 font-semibold">
                          <FranchiseBadge code={h.franchise_code} size="xs" /> {h.franchise_code}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                  <div className="px-3 py-2 rounded-xl bg-[#060D1E] border border-white/10">
                    <div className="text-[10px] text-slate-400">Squad Score</div>
                    <div className="font-mono-num text-xs font-extrabold text-sky-300">
                      {h.squad_rating.toFixed(1)}/100
                    </div>
                  </div>
                  <div className="px-3 py-2 rounded-xl bg-[#060D1E] border border-white/10">
                    <div className="text-[10px] text-slate-400">Playing XI</div>
                    <div className="font-mono-num text-xs font-extrabold text-emerald-300">
                      {h.playing_xi_rating.toFixed(1)}/100
                    </div>
                  </div>
                  <div className="px-3 py-2 rounded-xl bg-[#060D1E] border border-[#D4AF37]/30">
                    <div className="text-[10px] text-[#F6E27A]">Combined</div>
                    <div className="font-mono-num text-xs font-extrabold gold-text">
                      {h.combined_score.toFixed(1)}/100
                    </div>
                  </div>
                  <div className="px-3 py-2 rounded-xl bg-[#060D1E] border border-white/10">
                    <div className="text-[10px] text-slate-400">Purse Left</div>
                    <div className="font-mono-num text-xs font-extrabold text-white">
                      {formatMoneyCr(h.remaining_purse_cr)}
                    </div>
                  </div>
                </div>
              </div>

              {h.players_acquired_json && h.players_acquired_json.length > 0 && (
                <div className="pt-3 border-t border-white/10 space-y-2">
                  <div className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#D4AF37]" /> Squad Built ({h.players_acquired_json.length} players)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {h.players_acquired_json.slice(0, 15).map((p, idx) => (
                      <span
                        key={`${p.name}-${idx}`}
                        className="px-2.5 py-1 rounded-lg bg-[#060D1E]/75 border border-white/10 text-[11px] text-slate-200"
                      >
                        <Award className="w-3 h-3 text-[#D4AF37] inline mr-1" />
                        {p.name}{' '}
                        <span className="font-mono-num text-[#F6E27A]">{formatMoneyCr(p.priceCr)}</span>
                      </span>
                    ))}
                    {h.players_acquired_json.length > 15 && (
                      <span className="px-2 py-1 text-[11px] text-slate-400">
                        +{h.players_acquired_json.length - 15} more
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
