import React from 'react';
import { Download, FileSpreadsheet, FileText, Trophy, Plane, TrendingUp, BarChart3 } from 'lucide-react';
import { API_BASE } from '../../lib/api';
import {
  exportAuctionPdfReport,
  exportLeaderboardCsv,
  exportLeaderboardPdf,
} from '../../lib/pdfExport';
import { formatMoneyCr, roleLabel, type RoomSnapshot } from '../../types/auction';
import { FranchiseBadge } from '../FranchiseBadge';
import { PostAuctionActionsCard } from './PostAuctionActionsCard';

interface ResultsDashboardProps {
  snapshot: RoomSnapshot;
  currentParticipantId?: string;
  isHost?: boolean;
}

export const ResultsDashboard: React.FC<ResultsDashboardProps> = ({
  snapshot,
  currentParticipantId = '',
  isHost = false,
}) => {
  const { room, franchises, retentions, soldLots, unsoldLots, teamAnalysis = [] } = snapshot;

  const totalAuctionSpend = franchises.reduce((acc, f) => acc + f.auction_spent_cr, 0);
  const totalRetentionSpend = franchises.reduce((acc, f) => acc + f.retention_spent_cr, 0);
  const topBuys = [...soldLots].sort((a, b) => b.final_price_cr - a.final_price_cr);
  const highestBuy = topBuys[0];

  const overseasBought = soldLots.filter((s) => s.is_overseas);
  const overseasRetained = retentions.filter((r) => r.is_overseas);

  const handleDownloadCsv = () => {
    window.open(`${API_BASE}/api/rooms/${room.id}/export/csv`, '_blank');
  };

  return (
    <div className="space-y-6">
      {/* Header & Exports */}
      <div className="navy-card-strong rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
            <Trophy className="w-6 h-6 text-[#D4AF37]" />
            Auction Results & Analytics
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {room.title} • Room {room.room_code} • IPL {room.season_year} {room.auction_type}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleDownloadCsv}
            className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white flex items-center gap-2 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
            Export CSV Report
          </button>
          <button
            onClick={() => exportAuctionPdfReport(snapshot)}
            className="px-5 py-2.5 rounded-xl gold-gradient text-[#060D1E] text-xs font-extrabold flex items-center gap-2 cursor-pointer shadow-lg shadow-[#D4AF37]/20"
          >
            <FileText className="w-4 h-4" />
            <Download className="w-3.5 h-3.5" />
            Download PDF Report
          </button>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="navy-card rounded-2xl p-4">
          <div className="text-xs text-slate-400">Highest Priced Buy</div>
          <div className="font-mono-num text-xl font-extrabold gold-text mt-1">
            {highestBuy ? formatMoneyCr(highestBuy.final_price_cr) : '—'}
          </div>
          <div className="text-xs text-slate-300 mt-1 truncate">
            {highestBuy ? `${highestBuy.name} (${highestBuy.winning_franchise_code})` : 'No auction buys yet'}
          </div>
        </div>

        <div className="navy-card rounded-2xl p-4">
          <div className="text-xs text-slate-400">Auction Expenditure</div>
          <div className="font-mono-num text-xl font-extrabold text-emerald-300 mt-1">
            {formatMoneyCr(totalAuctionSpend)}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Retention Spend: {formatMoneyCr(totalRetentionSpend)}
          </div>
        </div>

        <div className="navy-card rounded-2xl p-4">
          <div className="text-xs text-slate-400">Players Sold / Retained</div>
          <div className="font-mono-num text-xl font-extrabold text-white mt-1">
            {soldLots.length} / {retentions.length}
          </div>
          <div className="text-xs text-rose-300 mt-1">Unsold: {unsoldLots.length}</div>
        </div>

        <div className="navy-card rounded-2xl p-4">
          <div className="text-xs text-slate-400 flex items-center gap-1">
            <Plane className="w-3.5 h-3.5 text-amber-300" /> Overseas Breakdown
          </div>
          <div className="font-mono-num text-xl font-extrabold text-amber-200 mt-1">
            {overseasBought.length + overseasRetained.length} Total
          </div>
          <div className="text-xs text-slate-400 mt-1">
            {overseasBought.length} Bought • {overseasRetained.length} Retained
          </div>
        </div>
      </div>

      {/* Team Analyzer Rankings */}
      {teamAnalysis.length > 0 && (
        <div className="navy-card rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#D4AF37]" />
              Team Analyzer Final Rankings (Squad + Playing XI Combined)
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => exportLeaderboardCsv(snapshot)}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-300" />
                Leaderboard CSV
              </button>
              <button
                onClick={() => exportLeaderboardPdf(snapshot)}
                className="px-3 py-1.5 rounded-lg gold-gradient text-[#060D1E] text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download Leaderboard PDF
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#060D1E] text-slate-400 uppercase text-[11px]">
                <tr>
                  <th className="py-3 px-4">Rank</th>
                  <th className="py-3 px-3">Franchise</th>
                  <th className="py-3 px-3">Whole Squad (/100)</th>
                  <th className="py-3 px-3">Playing XI (/100)</th>
                  <th className="py-3 px-4">Combined Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {teamAnalysis.map((a) => {
                  const meta = franchises.find((f) => f.franchise_code === a.franchiseCode);
                  return (
                    <tr key={a.franchiseCode} className="hover:bg-white/[0.03]">
                      <td className="py-3 px-4 font-mono-num font-extrabold text-[#F6E27A]">#{a.rank}</td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <FranchiseBadge
                            code={a.franchiseCode}
                            primaryColor={meta?.primary_color}
                            secondaryColor={meta?.secondary_color}
                            size="xs"
                          />
                          <span className="font-bold text-white">{meta?.name || a.franchiseCode}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono-num font-bold text-sky-300">
                        {a.squadRating.toFixed(1)} / 100
                      </td>
                      <td className="py-3 px-3 font-mono-num font-bold text-emerald-300">
                        {a.playingXiRating.toFixed(1)} / 100
                      </td>
                      <td className="py-3 px-4 font-mono-num font-extrabold gold-text">
                        {a.combinedScore.toFixed(1)} / 100
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Team-Wise Expenditure Table */}
      <div className="navy-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10">
          <h3 className="font-display text-base font-bold text-white">Team-Wise Expenditure & Purse Remaining</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#060D1E] text-slate-400 uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">Franchise</th>
                <th className="py-3 px-3">Squad</th>
                <th className="py-3 px-3">Overseas</th>
                <th className="py-3 px-3">Retained Spend</th>
                <th className="py-3 px-3">Auction Spend</th>
                <th className="py-3 px-3">Remaining Purse</th>
                <th className="py-3 px-4">RTM Left</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {franchises.map((f) => (
                <tr key={f.franchise_code} className="hover:bg-white/[0.03]">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <FranchiseBadge
                        code={f.franchise_code}
                        primaryColor={f.primary_color}
                        secondaryColor={f.secondary_color}
                        size="xs"
                      />
                      <span className="font-bold text-white">{f.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3 font-mono-num text-slate-200">
                    {f.squad_count}/{room.config.maxSquadSize}
                  </td>
                  <td className="py-3 px-3 font-mono-num text-amber-200">
                    {f.overseas_count}/{room.config.maxOverseas}
                  </td>
                  <td className="py-3 px-3 font-mono-num text-slate-300">
                    {formatMoneyCr(f.retention_spent_cr)}
                  </td>
                  <td className="py-3 px-3 font-mono-num text-sky-300">
                    {formatMoneyCr(f.auction_spent_cr)}
                  </td>
                  <td className="py-3 px-3 font-mono-num font-bold text-emerald-300">
                    {formatMoneyCr(f.remaining_purse_cr)}
                  </td>
                  <td className="py-3 px-4 font-mono-num text-purple-300">{f.rtm_cards_remaining}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Top Priced Signings */}
      <div className="navy-card rounded-2xl p-5 space-y-4">
        <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-[#D4AF37]" /> Highest-Priced Auction Signings
        </h3>
        {topBuys.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">No players sold in the auction yet.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {topBuys.slice(0, 12).map((s, idx) => (
              <div
                key={s.id}
                className="p-3 rounded-xl bg-[#060D1E]/75 border border-white/10 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono-num text-xs font-bold text-[#F6E27A] w-5">#{idx + 1}</span>
                  <FranchiseBadge code={s.winning_franchise_code} size="xs" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">{s.name}</div>
                    <div className="text-[11px] text-slate-400">
                      {roleLabel(s.playing_role)} • {s.nationality} • {s.acquisition_method}
                    </div>
                  </div>
                </div>
                <div className="font-mono-num text-sm font-extrabold text-emerald-300 shrink-0">
                  {formatMoneyCr(s.final_price_cr)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {currentParticipantId && (
        <PostAuctionActionsCard
          snapshot={snapshot}
          currentParticipantId={currentParticipantId}
          isHost={isHost}
        />
      )}
    </div>
  );
};
