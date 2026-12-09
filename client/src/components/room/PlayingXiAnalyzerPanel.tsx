import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  CheckCircle2,
  Crown,
  Download,
  FileSpreadsheet,
  Plane,
  Save,
  ShieldAlert,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { exportLeaderboardCsv, exportLeaderboardPdf } from '../../lib/pdfExport';
import { roleLabel, type RoomSnapshot } from '../../types/auction';
import { FranchiseBadge } from '../FranchiseBadge';
import { PostAuctionActionsCard } from './PostAuctionActionsCard';

interface PlayingXiAnalyzerPanelProps {
  snapshot: RoomSnapshot;
  currentParticipantId: string;
  myFranchiseCode: string | null;
  isHost: boolean;
}

interface RosterPlayerView {
  playerId: string;
  name: string;
  nationality: string;
  playingRole: string;
  isOverseas: boolean;
  priceCr: number;
  method: string;
  rating: number;
}

export const PlayingXiAnalyzerPanel: React.FC<PlayingXiAnalyzerPanelProps> = ({
  snapshot,
  currentParticipantId,
  myFranchiseCode,
  isHost,
}) => {
  const { room, franchises, retentions, soldLots, teamAnalysis = [] } = snapshot;
  const [selectedFranchise, setSelectedFranchise] = useState<string>(
    myFranchiseCode || franchises[0]?.franchise_code || 'CSK'
  );
  const [draftXiIds, setDraftXiIds] = useState<string[]>([]);
  const [captainId, setCaptainId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (myFranchiseCode) setSelectedFranchise(myFranchiseCode);
  }, [myFranchiseCode]);

  const currentAnalysis = useMemo(
    () => teamAnalysis.find((a) => a.franchiseCode === selectedFranchise) || null,
    [teamAnalysis, selectedFranchise]
  );

  // Sync local draft whenever saved/analyzed XI changes for selected team
  useEffect(() => {
    if (currentAnalysis) {
      setDraftXiIds(currentAnalysis.selectedXiIds || []);
      setCaptainId(currentAnalysis.captainPlayerId || null);
    } else {
      setDraftXiIds([]);
      setCaptainId(null);
    }
  }, [
    selectedFranchise,
    currentAnalysis?.selectedXiIds?.join(','),
    currentAnalysis?.captainPlayerId,
  ]);

  const teamRoster: RosterPlayerView[] = useMemo(() => {
    const ratingsMap = currentAnalysis?.playerRatings || {};
    const retained = retentions
      .filter((r) => r.franchise_code === selectedFranchise)
      .map((r) => ({
        playerId: r.player_id,
        name: r.name,
        nationality: r.nationality,
        playingRole: r.playing_role,
        isOverseas: r.is_overseas,
        priceCr: r.deduction_cr,
        method: 'RETAINED',
        rating: ratingsMap[r.player_id] ?? 75,
      }));
    const bought = soldLots
      .filter((s) => s.winning_franchise_code === selectedFranchise)
      .map((s) => ({
        playerId: s.player_id,
        name: s.name,
        nationality: s.nationality,
        playingRole: s.playing_role,
        isOverseas: s.is_overseas,
        priceCr: s.final_price_cr,
        method: s.acquisition_method || 'AUCTION',
        rating: ratingsMap[s.player_id] ?? 72,
      }));
    return [...retained, ...bought].sort((a, b) => b.rating - a.rating);
  }, [retentions, soldLots, selectedFranchise, currentAnalysis?.playerRatings]);

  const draftOverseasCount = useMemo(
    () =>
      teamRoster.filter((p) => draftXiIds.includes(p.playerId) && p.isOverseas).length,
    [teamRoster, draftXiIds]
  );

  const canEditSelected = isHost || myFranchiseCode === selectedFranchise;
  const maxXiTarget = Math.min(11, teamRoster.length);

  const toggleXiPlayer = (player: RosterPlayerView) => {
    if (!canEditSelected) return;
    setError(null);
    setDraftXiIds((prev) => {
      if (prev.includes(player.playerId)) {
        const next = prev.filter((id) => id !== player.playerId);
        if (captainId === player.playerId) setCaptainId(next[0] || null);
        return next;
      }
      if (prev.length >= maxXiTarget) {
        setError(`Playing XI can contain at most ${maxXiTarget} players.`);
        return prev;
      }
      const currentOs = teamRoster.filter((p) => prev.includes(p.playerId) && p.isOverseas).length;
      if (player.isOverseas && currentOs >= 4) {
        setError('IPL Playing XI allows a maximum of 4 Overseas players.');
        return prev;
      }
      const next = [...prev, player.playerId];
      if (!captainId) setCaptainId(player.playerId);
      return next;
    });
  };

  const handleSaveManual = async () => {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await apiRequest(`/rooms/${room.id}/playing-xi`, {
        method: 'POST',
        body: JSON.stringify({
          actorParticipantId: currentParticipantId,
          franchiseCode: selectedFranchise,
          playerIds: draftXiIds,
          captainPlayerId: captainId,
        }),
      });
      setMessage(`Saved Playing XI for ${selectedFranchise} and updated Team Analyzer scores.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save Playing XI');
    } finally {
      setSaving(false);
    }
  };

  const handleAiPick = async () => {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await apiRequest(`/rooms/${room.id}/playing-xi/ai`, {
        method: 'POST',
        body: JSON.stringify({
          actorParticipantId: currentParticipantId,
          franchiseCode: selectedFranchise,
        }),
      });
      setMessage(`AI selected the highest-rated balanced Playing XI for ${selectedFranchise}!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI Pick failed');
    } finally {
      setSaving(false);
    }
  };

  const selectedFranchiseMeta = franchises.find((f) => f.franchise_code === selectedFranchise);

  return (
    <div className="space-y-6">
      {/* Combined 10-Team Rankings Leaderboard */}
      <div className="navy-card-strong rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
              <BarChart3 className="w-6 h-6 text-[#D4AF37]" />
              Team Analyzer & Combined Rankings
            </h2>
            <p className="text-xs text-slate-400">
              Each franchise receives a Whole Squad Rating (out of 100 for up to 25 players) and a Playing XI Rating (out of 100), ranked combinedly (#1 to #10).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {room.status !== 'COMPLETED' && (
              <span className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-200 text-[11px] font-semibold">
                Live Preview • Finalizes after Auction
              </span>
            )}
            <button
              onClick={() => exportLeaderboardCsv(snapshot)}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-300" />
              Leaderboard CSV
            </button>
            <button
              onClick={() => exportLeaderboardPdf(snapshot)}
              className="px-3.5 py-2 rounded-xl gold-gradient text-[#060D1E] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-lg shadow-[#D4AF37]/20"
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
                <th className="py-3 px-3">Squad Size</th>
                <th className="py-3 px-3">Whole Squad (/100)</th>
                <th className="py-3 px-3">Playing XI (/100)</th>
                <th className="py-3 px-3">XI Mode</th>
                <th className="py-3 px-4">Combined Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {teamAnalysis.map((a) => {
                const meta = franchises.find((f) => f.franchise_code === a.franchiseCode);
                const isSelected = selectedFranchise === a.franchiseCode;
                return (
                  <tr
                    key={a.franchiseCode}
                    onClick={() => setSelectedFranchise(a.franchiseCode)}
                    className={`cursor-pointer transition ${
                      isSelected ? 'bg-[#D4AF37]/10' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <td className="py-3 px-4 font-mono-num font-extrabold">
                      <span
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs ${
                          a.rank === 1
                            ? 'gold-gradient text-[#060D1E]'
                            : a.rank <= 3
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                            : 'bg-white/5 text-slate-300'
                        }`}
                      >
                        #{a.rank}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <FranchiseBadge
                          code={a.franchiseCode}
                          primaryColor={meta?.primary_color}
                          secondaryColor={meta?.secondary_color}
                          size="xs"
                        />
                        <span className="font-bold text-white">{meta?.name || a.franchiseCode}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono-num text-slate-300">
                      {a.squadCount}/{room.config.maxSquadSize}
                    </td>
                    <td className="py-3 px-3 font-mono-num font-bold text-sky-300">
                      {a.squadRating.toFixed(1)} / 100
                    </td>
                    <td className="py-3 px-3 font-mono-num font-bold text-emerald-300">
                      {a.playingXiRating.toFixed(1)} / 100
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          a.xiMode === 'AI'
                            ? 'bg-purple-500/20 text-purple-200 border border-purple-400/35'
                            : a.xiMode === 'MANUAL'
                            ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35'
                            : 'bg-slate-700 text-slate-300'
                        }`}
                      >
                        {a.xiMode === 'AUTO_PREVIEW' ? 'Auto Preview' : a.xiMode}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono-num font-extrabold gold-text">
                      {a.combinedScore.toFixed(1)} / 100{' '}
                      <span className="text-[10px] text-slate-400 font-normal">
                        ({a.combinedTotal200.toFixed(1)}/200)
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Team Picker Strip */}
      <div className="flex flex-wrap gap-2">
        {franchises.map((f) => {
          const score = teamAnalysis.find((a) => a.franchiseCode === f.franchise_code);
          const active = selectedFranchise === f.franchise_code;
          return (
            <button
              key={f.franchise_code}
              onClick={() => setSelectedFranchise(f.franchise_code)}
              className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer transition ${
                active
                  ? 'gold-gradient text-[#060D1E] border-transparent shadow-md'
                  : 'bg-[#0D1834] border-white/10 text-slate-300 hover:border-white/25'
              }`}
            >
              <FranchiseBadge code={f.franchise_code} size="xs" />
              <span>{f.franchise_code}</span>
              {score && (
                <span className={`font-mono-num text-[10px] ${active ? 'text-[#060D1E]/80' : 'text-[#F6E27A]'}`}>
                  #{score.rank}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Team Playing XI Builder + Detailed Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 navy-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#D4AF37]" />
                {selectedFranchiseMeta?.name || selectedFranchise} — Playing XI ({draftXiIds.length}/11)
              </h3>
              <p className="text-xs text-slate-400">
                Select up to 11 players manually (max 4 overseas • currently {draftOverseasCount}/4 OS) or click AI Best Pick.
              </p>
            </div>

            {canEditSelected && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleAiPick}
                  disabled={saving || teamRoster.length === 0}
                  className="px-4 py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/45 text-purple-200 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" /> AI Best Pick
                </button>
                <button
                  onClick={handleSaveManual}
                  disabled={saving || draftXiIds.length === 0}
                  className="px-4 py-2 rounded-xl gold-gradient text-[#060D1E] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" /> Save Playing XI
                </button>
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-400/40 text-xs text-red-200 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" /> {error}
            </div>
          )}
          {message && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-xs text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" /> {message}
            </div>
          )}

          {teamRoster.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No players in {selectedFranchise}&apos;s squad yet. Retain or win players in the auction first!
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {teamRoster.map((p) => {
                const inXi = draftXiIds.includes(p.playerId);
                const isCaptain = captainId === p.playerId && inXi;
                return (
                  <div
                    key={p.playerId}
                    onClick={() => toggleXiPlayer(p)}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-2 transition ${
                      inXi
                        ? 'bg-emerald-500/15 border-emerald-400/50 text-white'
                        : 'bg-[#060D1E]/75 border-white/10 text-slate-300 hover:border-white/25'
                    } ${canEditSelected ? 'cursor-pointer' : ''}`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold flex items-center gap-1.5 truncate">
                        <span className="truncate">{p.name}</span>
                        {p.isOverseas && <Plane className="w-3 h-3 text-amber-300 shrink-0" />}
                        {isCaptain && (
                          <span className="px-1.5 py-0.5 rounded bg-[#D4AF37] text-[#060D1E] text-[10px] font-extrabold shrink-0">
                            C
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {roleLabel(p.playingRole)} • {p.nationality} • {p.method}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 font-mono-num text-[11px] font-bold text-[#F6E27A]">
                        OVR {p.rating}
                      </span>
                      {inXi && canEditSelected && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCaptainId(p.playerId);
                          }}
                          title="Make Captain"
                          className={`p-1.5 rounded-lg border text-[10px] font-bold cursor-pointer ${
                            isCaptain
                              ? 'bg-[#D4AF37] border-[#D4AF37] text-[#060D1E]'
                              : 'bg-white/5 border-white/15 text-slate-300 hover:text-white'
                          }`}
                        >
                          <Crown className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Team Score Card Breakdown */}
        <div className="lg:col-span-4 navy-card rounded-2xl p-5 space-y-4 h-fit">
          <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
            <Award className="w-4 h-4 text-[#D4AF37]" />
            {selectedFranchise} Rating Card
          </h3>

          {currentAnalysis ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-[#060D1E] border border-sky-400/25">
                  <div className="text-[11px] text-slate-400">Whole Squad</div>
                  <div className="font-mono-num text-2xl font-extrabold text-sky-300 mt-0.5">
                    {currentAnalysis.squadRating.toFixed(1)}
                    <span className="text-xs text-slate-400">/100</span>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#060D1E] border border-emerald-400/25">
                  <div className="text-[11px] text-slate-400">Playing XI</div>
                  <div className="font-mono-num text-2xl font-extrabold text-emerald-300 mt-0.5">
                    {currentAnalysis.playingXiRating.toFixed(1)}
                    <span className="text-xs text-slate-400">/100</span>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/35 flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-[#F6E27A] uppercase font-bold tracking-wider">
                    Combined Rank
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5">
                    Combined {currentAnalysis.combinedScore.toFixed(1)} / 100
                  </div>
                </div>
                <div className="font-display text-3xl font-extrabold gold-text">
                  #{currentAnalysis.rank}
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="font-bold text-slate-300 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#D4AF37]" /> Squad Balance
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-lg bg-[#060D1E]/70 border border-white/10 flex justify-between">
                    <span className="text-slate-400">Batters</span>
                    <strong className="text-white">{currentAnalysis.breakdown.battersCount}</strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#060D1E]/70 border border-white/10 flex justify-between">
                    <span className="text-slate-400">Wicketkeepers</span>
                    <strong className="text-white">{currentAnalysis.breakdown.wkCount}</strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#060D1E]/70 border border-white/10 flex justify-between">
                    <span className="text-slate-400">All-Rounders</span>
                    <strong className="text-white">{currentAnalysis.breakdown.allRoundersCount}</strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#060D1E]/70 border border-white/10 flex justify-between">
                    <span className="text-slate-400">Bowlers</span>
                    <strong className="text-white">{currentAnalysis.breakdown.bowlersCount}</strong>
                  </div>
                </div>
                <div className="text-[11px] text-slate-400 pt-1">
                  Avg Squad Player OVR: <strong className="text-white">{currentAnalysis.breakdown.avgSquadPlayerRating}</strong> • Avg XI OVR: <strong className="text-white">{currentAnalysis.breakdown.avgXiPlayerRating}</strong>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-400">Analysis pending.</div>
          )}
        </div>
      </div>

      {/* Post-Leaderboard Actions: Same-Room Next Auction, Different Room, Go Home */}
      <PostAuctionActionsCard
        snapshot={snapshot}
        currentParticipantId={currentParticipantId}
        isHost={isHost}
      />
    </div>
  );
};
