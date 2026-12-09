import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Gavel, Sliders, ShieldAlert, CheckCircle2, ArrowRight } from 'lucide-react';
import { apiRequest, saveRoomSession } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatMoneyCr, type AuctionType, type Franchise, type Ruleset, type RulesMode } from '../types/auction';

export const CreateAuctionPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [rulesets, setRulesets] = useState<Ruleset[]>([]);
  const [franchises, setFranchises] = useState<Franchise[]>([]);

  const [hostDisplayName, setHostDisplayName] = useState(user?.displayName || '');
  const [title, setTitle] = useState('');
  const [auctionType, setAuctionType] = useState<AuctionType>('MEGA');
  const [seasonYear, setSeasonYear] = useState<number>(2027);
  const [rulesMode, setRulesMode] = useState<RulesMode>('OFFICIAL');
  const [hostFranchiseCode, setHostFranchiseCode] = useState<string>('CSK');

  // Configurable parameters (auto-populated from selected season ruleset)
  const [basePurseCr, setBasePurseCr] = useState<number>(130);
  const [minSquadSize, setMinSquadSize] = useState<number>(18);
  const [maxSquadSize, setMaxSquadSize] = useState<number>(25);
  const [maxOverseas, setMaxOverseas] = useState<number>(8);
  const [maxRetentions, setMaxRetentions] = useState<number>(6);
  const [maxCappedRetentions, setMaxCappedRetentions] = useState<number>(5);
  const [maxUncappedRetentions, setMaxUncappedRetentions] = useState<number>(2);
  const [rtmEnabled, setRtmEnabled] = useState<boolean>(true);
  const [rtmMode, setRtmMode] = useState<'NONE' | 'CLASSIC_MATCH' | 'IPL_2025_HIKE'>('IPL_2025_HIKE');
  const [rtmMaxCombined, setRtmMaxCombined] = useState<number>(6);
  const [timerSeconds, setTimerSeconds] = useState<number>(15);
  const [tradeDurationSeconds, setTradeDurationSeconds] = useState<number>(300);
  const [auctionOrder, setAuctionOrder] = useState<'OFFICIAL_SETS' | 'HIGHEST_BASE_FIRST' | 'ROLE_GROUPED' | 'RANDOMIZED'>('OFFICIAL_SETS');
  const [includeUncapped, setIncludeUncapped] = useState<boolean>(true);
  const [includeOverseas, setIncludeOverseas] = useState<boolean>(true);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ rulesets: Ruleset[] }>('/rulesets').then((d) => setRulesets(d.rulesets)).catch(() => {});
    apiRequest<{ franchises: Franchise[] }>('/franchises').then((d) => setFranchises(d.franchises)).catch(() => {});
  }, []);

  // Match ruleset for (seasonYear, auctionType), or synthesize for any year + auctionType combination
  const matchedRuleset =
    rulesets.find((r) => r.season_year === seasonYear && r.auction_type === auctionType) ||
    rulesets.find(
      (r) =>
        r.auction_type === (auctionType === 'CUSTOM' ? 'CUSTOM' : auctionType) &&
        (seasonYear >= 2025 ? r.season_year >= 2025 : r.season_year < 2025)
    ) ||
    rulesets.find((r) => r.season_year === seasonYear) ||
    rulesets.find((r) => r.auction_type === 'CUSTOM');

  useEffect(() => {
    if (!matchedRuleset) return;
    setBasePurseCr(matchedRuleset.base_purse_cr);
    setMinSquadSize(matchedRuleset.min_squad_size);
    setMaxSquadSize(matchedRuleset.max_squad_size);
    setMaxOverseas(matchedRuleset.max_overseas);
    setMaxRetentions(matchedRuleset.max_retentions);
    setMaxCappedRetentions(matchedRuleset.max_capped_retentions ?? matchedRuleset.max_retentions);
    setMaxUncappedRetentions(matchedRuleset.max_uncapped_retentions ?? matchedRuleset.max_retentions);
    setRtmEnabled(matchedRuleset.rtm_enabled);
    setRtmMode(matchedRuleset.rtm_mode);
    setRtmMaxCombined(matchedRuleset.rtm_max_combined_with_retentions);
    setTimerSeconds(matchedRuleset.default_timer_seconds);
  }, [matchedRuleset?.id, auctionType, seasonYear]);

  // Any season can be paired with Mega, Mini, or Custom auction
  const handleAuctionTypeChange = (nextType: AuctionType) => {
    setAuctionType(nextType);
    if (nextType === 'CUSTOM') {
      setRulesMode('CUSTOM');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!hostDisplayName.trim()) {
      setError('Please enter your host display name.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim() || `IPL ${seasonYear} ${auctionType} Auction`,
        hostDisplayName: hostDisplayName.trim(),
        auctionType,
        seasonYear,
        rulesMode,
        hostFranchiseCode: hostFranchiseCode || null,
        customConfig: {
          basePurseCr,
          minSquadSize,
          maxSquadSize,
          maxOverseas,
          maxRetentions,
          maxCappedRetentions: rulesMode === 'CUSTOM' ? maxCappedRetentions : matchedRuleset?.max_capped_retentions ?? null,
          maxUncappedRetentions: rulesMode === 'CUSTOM' ? maxUncappedRetentions : matchedRuleset?.max_uncapped_retentions ?? null,
          rtmEnabled,
          rtmMode: rtmEnabled ? rtmMode : 'NONE',
          rtmMaxCombinedWithRetentions: rtmEnabled ? rtmMaxCombined : 0,
          timerSeconds,
          tradeDurationSeconds,
          enableTrading: true,
          auctionOrder,
          playerPoolFilter: {
            includeUncapped,
            includeOverseas,
          },
        },
      };

      const res = await apiRequest<{
        roomId: string;
        roomCode: string;
        participantId: string;
        sessionToken: string;
      }>('/rooms', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      saveRoomSession({
        roomId: res.roomId,
        roomCode: res.roomCode,
        participantId: res.participantId,
        sessionToken: res.sessionToken,
        displayName: hostDisplayName.trim(),
      });

      navigate(`/room/${res.roomCode}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create room');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Create IPL Auction Room</h1>
        <p className="text-sm text-slate-400 mt-1">
          Select an auction format and season to automatically load official BCCI rules, or customize every parameter.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/15 border border-red-400/40 text-red-200 text-sm flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Step 1: Host & Mode */}
        <div className="navy-card rounded-2xl p-6 space-y-5">
          <h2 className="font-display text-lg font-bold text-[#F6E27A] flex items-center gap-2">
            <Gavel className="w-5 h-5" /> 1. Auction Mode & Host Identity
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(['MEGA', 'MINI', 'CUSTOM'] as AuctionType[]).map((type) => (
              <button
                type="button"
                key={type}
                onClick={() => handleAuctionTypeChange(type)}
                className={`p-4 rounded-xl border text-left transition ${
                  auctionType === type
                    ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-white shadow-lg shadow-[#D4AF37]/10'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                <div className="font-bold text-sm">{type} AUCTION</div>
                <div className="text-xs text-slate-400 mt-1">
                  {type === 'MEGA' && 'Full rebuild, retention slabs & RTM cards'}
                  {type === 'MINI' && 'Carry over retained squads & leftover purses'}
                  {type === 'CUSTOM' && 'Full control over purse, squads, timer & RTM'}
                </div>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Host Display Name *</label>
              <input
                type="text"
                required
                value={hostDisplayName}
                onChange={(e) => setHostDisplayName(e.target.value)}
                placeholder="e.g. Dhoni_Fan_07"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#060D1E] border border-white/15 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">IPL Season (Player Pool) *</label>
              <select
                value={seasonYear}
                onChange={(e) => setSeasonYear(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#060D1E] border border-white/15 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
              >
                <option value={2027}>IPL 2027 (Latest Updated 2027 List)</option>
                <option value={2026}>IPL 2026 (Updated 2026 List)</option>
                <option value={2025}>IPL 2025 (Mega Cycle Pool)</option>
                <option value={2024}>IPL 2024 Pool</option>
                <option value={2022}>IPL 2022 Pool</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Ruleset Mode</label>
              <select
                value={rulesMode}
                onChange={(e) => setRulesMode(e.target.value as RulesMode)}
                disabled={auctionType === 'CUSTOM'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#060D1E] border border-white/15 text-sm text-white focus:border-[#D4AF37] focus:outline-none disabled:opacity-60"
              >
                <option value="OFFICIAL">Official IPL {seasonYear} Rules</option>
                <option value="CUSTOM">Custom Overrides</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Host Franchise</label>
              <select
                value={hostFranchiseCode}
                onChange={(e) => setHostFranchiseCode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#060D1E] border border-white/15 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
              >
                <option value="">Spectator / Auctioneer Only</option>
                {franchises.map((f) => (
                  <option key={f.code} value={f.code}>
                    {f.code} — {f.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Auction Room Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`IPL ${seasonYear} ${auctionType} Auction`}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#060D1E] border border-white/15 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
            />
          </div>
        </div>

        {/* Step 2: Official Rules Banner + Parameters */}
        <div className="navy-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#F6E27A] flex items-center gap-2">
              <Sliders className="w-5 h-5" /> 2. Season Rules, Purse & Auction Flow
            </h2>
            {matchedRuleset && (
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300 bg-emerald-500/15 border border-emerald-400/30 px-3 py-1 rounded-full">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Loaded: {matchedRuleset.name}
              </span>
            )}
          </div>

          {matchedRuleset && (
            <div className="p-3.5 rounded-xl bg-[#060D1E]/70 border border-white/10 text-xs text-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span>{matchedRuleset.description}</span>
              <span className="text-[11px] text-slate-500 shrink-0">
                Source: {matchedRuleset.source_name}
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Base Purse (₹ Cr)</label>
              <input
                type="number"
                step="0.5"
                disabled={rulesMode === 'OFFICIAL'}
                value={basePurseCr}
                onChange={(e) => setBasePurseCr(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#060D1E] border border-white/15 text-sm text-white disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Min Squad Size</label>
              <input
                type="number"
                disabled={rulesMode === 'OFFICIAL'}
                value={minSquadSize}
                onChange={(e) => setMinSquadSize(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#060D1E] border border-white/15 text-sm text-white disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Max Squad Size</label>
              <input
                type="number"
                disabled={rulesMode === 'OFFICIAL'}
                value={maxSquadSize}
                onChange={(e) => setMaxSquadSize(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#060D1E] border border-white/15 text-sm text-white disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Max Overseas</label>
              <input
                type="number"
                disabled={rulesMode === 'OFFICIAL'}
                value={maxOverseas}
                onChange={(e) => setMaxOverseas(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#060D1E] border border-white/15 text-sm text-white disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Max Retentions</label>
              <input
                type="number"
                disabled={rulesMode === 'OFFICIAL'}
                value={maxRetentions}
                onChange={(e) => setMaxRetentions(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#060D1E] border border-white/15 text-sm text-white disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">RTM Enabled</label>
              <select
                disabled={rulesMode === 'OFFICIAL'}
                value={rtmEnabled ? 'yes' : 'no'}
                onChange={(e) => setRtmEnabled(e.target.value === 'yes')}
                className="w-full px-3 py-2 rounded-lg bg-[#060D1E] border border-white/15 text-sm text-white disabled:opacity-60"
              >
                <option value="yes">Enabled ({rtmMode})</option>
                <option value="no">Disabled</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Bid Timer (Seconds)</label>
              <input
                type="number"
                min={5}
                max={60}
                value={timerSeconds}
                onChange={(e) => setTimerSeconds(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#060D1E] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Trade Window Timer (Sec)</label>
              <input
                type="number"
                min={30}
                max={900}
                step={30}
                value={tradeDurationSeconds}
                onChange={(e) => setTradeDurationSeconds(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#060D1E] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Auction Order</label>
              <select
                value={auctionOrder}
                onChange={(e) => setAuctionOrder(e.target.value as typeof auctionOrder)}
                className="w-full px-3 py-2 rounded-lg bg-[#060D1E] border border-white/15 text-sm text-white"
              >
                <option value="OFFICIAL_SETS">Official IPL Sets (Marquee → Uncapped)</option>
                <option value="HIGHEST_BASE_FIRST">Highest Base Price First</option>
                <option value="ROLE_GROUPED">Grouped by Playing Role</option>
                <option value="RANDOMIZED">Shuffled Random Order</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-2 text-xs text-slate-300">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeUncapped}
                onChange={(e) => setIncludeUncapped(e.target.checked)}
                className="accent-[#D4AF37]"
              />
              Include Uncapped Players
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeOverseas}
                onChange={(e) => setIncludeOverseas(e.target.checked)}
                className="accent-[#D4AF37]"
              />
              Include Overseas Players
            </label>
            <div className="text-slate-400 ml-auto">
              Purse Preview: <span className="text-[#F6E27A] font-bold">{formatMoneyCr(basePurseCr)}</span> per team
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="px-8 py-3.5 rounded-xl gold-gradient text-[#060D1E] font-extrabold text-base flex items-center gap-2 shadow-xl shadow-[#D4AF37]/25 hover:brightness-110 disabled:opacity-50 transition cursor-pointer"
          >
            {submitting ? 'Creating Auction Room...' : 'Launch Auction Lobby'}
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </form>
    </div>
  );
};
