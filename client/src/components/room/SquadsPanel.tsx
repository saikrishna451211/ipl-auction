import React from 'react';
import { Users, Plane, Shield, Wallet } from 'lucide-react';
import { formatMoneyCr, roleLabel, type RoomSnapshot } from '../../types/auction';
import { FranchiseBadge } from '../FranchiseBadge';

interface SquadsPanelProps {
  snapshot: RoomSnapshot;
  selectedFranchiseCode: string;
  onSelectFranchise: (code: string) => void;
}

export const SquadsPanel: React.FC<SquadsPanelProps> = ({
  snapshot,
  selectedFranchiseCode,
  onSelectFranchise,
}) => {
  const { room, franchises, retentions, soldLots } = snapshot;
  const activeFranchise =
    franchises.find((f) => f.franchise_code === selectedFranchiseCode) || franchises[0];

  const teamRetained = retentions.filter((r) => r.franchise_code === activeFranchise?.franchise_code);
  const teamBought = soldLots.filter((s) => s.winning_franchise_code === activeFranchise?.franchise_code);

  const allRoster = [
    ...teamRetained.map((r) => ({
      id: r.id,
      name: r.name,
      role: r.playing_role,
      nationality: r.nationality,
      isOverseas: r.is_overseas,
      method: 'RETAINED',
      price: r.deduction_cr,
    })),
    ...teamBought.map((s) => ({
      id: s.id,
      name: s.name,
      role: s.playing_role,
      nationality: s.nationality,
      isOverseas: s.is_overseas,
      method: s.acquisition_method,
      price: s.final_price_cr,
    })),
  ];

  const roleCounts = {
    BATTER: allRoster.filter((p) => p.role === 'BATTER').length,
    WICKETKEEPER: allRoster.filter((p) => p.role === 'WICKETKEEPER').length,
    ALL_ROUNDER: allRoster.filter((p) => p.role === 'ALL_ROUNDER').length,
    BOWLER: allRoster.filter((p) => p.role === 'BOWLER').length,
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
        {franchises.map((f) => (
          <button
            key={f.franchise_code}
            onClick={() => onSelectFranchise(f.franchise_code)}
            className={`p-2 rounded-xl border flex flex-col items-center gap-1 cursor-pointer transition ${
              activeFranchise?.franchise_code === f.franchise_code
                ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-white'
                : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10'
            }`}
          >
            <FranchiseBadge
              code={f.franchise_code}
              primaryColor={f.primary_color}
              secondaryColor={f.secondary_color}
              size="xs"
            />
            <span className="text-[11px] font-bold">{f.franchise_code}</span>
            <span className="text-[10px] font-mono-num text-emerald-300">
              {f.squad_count}/{room.config.maxSquadSize}
            </span>
          </button>
        ))}
      </div>

      {activeFranchise && (
        <div className="navy-card-strong rounded-2xl p-5 sm:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <FranchiseBadge
                code={activeFranchise.franchise_code}
                primaryColor={activeFranchise.primary_color}
                secondaryColor={activeFranchise.secondary_color}
                size="lg"
              />
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                  {activeFranchise.name}
                </h2>
                <p className="text-xs text-slate-400">
                  {activeFranchise.city} • {activeFranchise.titles_won} IPL Title(s)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#060D1E] border border-white/10">
                <div className="text-slate-400 flex items-center gap-1">
                  <Wallet className="w-3 h-3 text-emerald-400" /> Remaining
                </div>
                <div className="font-mono-num text-sm font-bold text-emerald-300 mt-0.5">
                  {formatMoneyCr(activeFranchise.remaining_purse_cr)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#060D1E] border border-white/10">
                <div className="text-slate-400 flex items-center gap-1">
                  <Users className="w-3 h-3 text-[#D4AF37]" /> Squad
                </div>
                <div className="font-mono-num text-sm font-bold text-white mt-0.5">
                  {activeFranchise.squad_count}/{room.config.maxSquadSize}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#060D1E] border border-white/10">
                <div className="text-slate-400 flex items-center gap-1">
                  <Plane className="w-3 h-3 text-amber-300" /> Overseas
                </div>
                <div className="font-mono-num text-sm font-bold text-amber-200 mt-0.5">
                  {activeFranchise.overseas_count}/{room.config.maxOverseas}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#060D1E] border border-white/10">
                <div className="text-slate-400 flex items-center gap-1">
                  <Shield className="w-3 h-3 text-purple-300" /> RTM Cards
                </div>
                <div className="font-mono-num text-sm font-bold text-purple-200 mt-0.5">
                  {activeFranchise.rtm_cards_remaining} left
                </div>
              </div>
            </div>
          </div>

          {/* Role Balance */}
          <div className="grid grid-cols-4 gap-2 text-center text-xs">
            <div className="p-2.5 rounded-xl bg-white/5">
              <div className="text-slate-400">Batters</div>
              <div className="font-bold text-white text-base">{roleCounts.BATTER}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5">
              <div className="text-slate-400">Wicketkeepers</div>
              <div className="font-bold text-white text-base">{roleCounts.WICKETKEEPER}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5">
              <div className="text-slate-400">All-Rounders</div>
              <div className="font-bold text-white text-base">{roleCounts.ALL_ROUNDER}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/5">
              <div className="text-slate-400">Bowlers</div>
              <div className="font-bold text-white text-base">{roleCounts.BOWLER}</div>
            </div>
          </div>

          {/* Squad Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#060D1E] text-slate-400 uppercase text-[11px] border-b border-white/10">
                <tr>
                  <th className="py-3 px-4">Player</th>
                  <th className="py-3 px-3">Role</th>
                  <th className="py-3 px-3">Nationality</th>
                  <th className="py-3 px-3">Acquisition</th>
                  <th className="py-3 px-4 text-right">Price</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {allRoster.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      No players in {activeFranchise.franchise_code} squad yet.
                    </td>
                  </tr>
                ) : (
                  allRoster.map((p) => (
                    <tr key={p.id} className="hover:bg-white/[0.03]">
                      <td className="py-3 px-4 font-bold text-white">
                        {p.name}{' '}
                        {p.isOverseas && (
                          <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                            OS
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-300">{roleLabel(p.role)}</td>
                      <td className="py-3 px-3 text-slate-300">{p.nationality}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            p.method === 'RETAINED'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : p.method === 'RTM'
                              ? 'bg-purple-500/15 text-purple-300'
                              : 'bg-sky-500/15 text-sky-300'
                          }`}
                        >
                          {p.method}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-bold text-[#F6E27A]">
                        {formatMoneyCr(p.price)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
