import React, { useEffect, useState } from 'react';
import {
  Database,
  RefreshCw,
  Search,
  History,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  DownloadCloud,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatMoneyCr, roleLabel, type CatalogPlayer, type Franchise } from '../types/auction';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { FranchiseBadge } from '../components/FranchiseBadge';

interface ImportLog {
  id: string;
  provider: string;
  season_year: number | null;
  status: string;
  records_imported: number;
  message: string;
  source_url: string | null;
  created_at: string;
}

export const DatabasePage: React.FC = () => {
  const [season, setSeason] = useState(2027);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [franchise, setFranchise] = useState('');
  const [viewMode, setViewMode] = useState<'CURRENT_POOL' | 'HISTORY'>('CURRENT_POOL');

  const [players, setPlayers] = useState<CatalogPlayer[]>([]);
  const [franchises, setFranchises] = useState<Franchise[]>([]);
  const [logs, setLogs] = useState<ImportLog[]>([]);
  const [loading, setLoading] = useState(false);

  const [syncProvider, setSyncProvider] = useState<'OFFICIAL_SNAPSHOT' | 'CRICAPI' | 'ROANUZ' | 'CUSTOM_JSON_FEED'>('OFFICIAL_SNAPSHOT');
  const [customFeedUrl, setCustomFeedUrl] = useState('');
  const [syncMessage, setSyncMessage] = useState<{ status: string; message: string; missing?: string[] } | null>(null);
  const [syncing, setSyncing] = useState(false);

  const fetchPlayers = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ season: String(season) });
      if (search) qs.set('search', search);
      if (role) qs.set('role', role);
      if (franchise) qs.set('franchise', franchise);
      const data = await apiRequest<{ players: CatalogPlayer[] }>(`/players?${qs.toString()}`);
      setPlayers(data.players);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const fetchLogs = () => {
    apiRequest<{ logs: ImportLog[] }>('/imports/logs').then((d) => setLogs(d.logs)).catch(() => {});
  };

  useEffect(() => {
    apiRequest<{ franchises: Franchise[] }>('/franchises').then((d) => setFranchises(d.franchises)).catch(() => {});
    fetchLogs();
  }, []);

  useEffect(() => {
    fetchPlayers();
  }, [season, role, franchise]);

  const handleImportSync = async () => {
    setSyncing(true);
    setSyncMessage(null);
    try {
      const res = await apiRequest<{
        status: string;
        message: string;
        missingCredentials?: string[];
      }>('/imports/sync', {
        method: 'POST',
        body: JSON.stringify({
          provider: syncProvider,
          seasonYear: season,
          customFeedUrl: syncProvider === 'CUSTOM_JSON_FEED' ? customFeedUrl : undefined,
        }),
      });
      setSyncMessage({
        status: res.status,
        message: res.message,
        missing: res.missingCredentials,
      });
      fetchLogs();
      fetchPlayers();
    } catch (err) {
      setSyncMessage({
        status: 'ERROR',
        message: err instanceof Error ? err.message : 'Sync failed',
      });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
            <Database className="w-7 h-7 text-[#D4AF37]" />
            Verified IPL Season-Wise Database
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Official BCCI/IPL records with clear separation between current season pools and historical auction archives.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode('CURRENT_POOL')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
              viewMode === 'CURRENT_POOL'
                ? 'gold-gradient text-[#060D1E]'
                : 'bg-white/5 text-slate-300 border border-white/10'
            }`}
          >
            IPL {season} Pool ({players.length})
          </button>
          <button
            onClick={() => setViewMode('HISTORY')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
              viewMode === 'HISTORY'
                ? 'gold-gradient text-[#060D1E]'
                : 'bg-white/5 text-slate-300 border border-white/10'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Historical Records
          </button>
        </div>
      </div>

      {/* Automatic Data Importer Card */}
      <div className="navy-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-bold text-sm text-[#F6E27A] flex items-center gap-2">
              <DownloadCloud className="w-4 h-4" /> Automatic IPL Data Importer
            </h2>
            <p className="text-xs text-slate-400">
              Sync verified official BCCI/IPL snapshots or connect live CricAPI / Roanuz / Custom HTTPS JSON feeds.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={syncProvider}
              onChange={(e) => setSyncProvider(e.target.value as typeof syncProvider)}
              className="px-3 py-2 rounded-xl bg-[#060D1E] border border-white/15 text-xs text-white"
            >
              <option value="OFFICIAL_SNAPSHOT">Official BCCI / IPL Snapshot (2022–2027)</option>
              <option value="CRICAPI">CricAPI Live Player Feed (Requires CRICAPI_KEY)</option>
              <option value="ROANUZ">Roanuz IPL Auction API (Requires ROANUZ_* keys)</option>
              <option value="CUSTOM_JSON_FEED">Custom Verified HTTPS JSON Feed</option>
            </select>

            {syncProvider === 'CUSTOM_JSON_FEED' && (
              <input
                type="url"
                value={customFeedUrl}
                onChange={(e) => setCustomFeedUrl(e.target.value)}
                placeholder="https://example.com/ipl-players.json"
                className="px-3 py-2 rounded-xl bg-[#060D1E] border border-white/15 text-xs text-white w-64"
              />
            )}

            <button
              onClick={handleImportSync}
              disabled={syncing}
              className="px-4 py-2 rounded-xl gold-gradient text-[#060D1E] font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Syncing...' : 'Run Auto-Import'}
            </button>
          </div>
        </div>

        {syncMessage && (
          <div
            className={`p-3 rounded-xl text-xs flex items-start gap-2 border ${
              syncMessage.status === 'SUCCESS'
                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                : syncMessage.status === 'CREDENTIALS_REQUIRED'
                ? 'bg-amber-500/15 border-amber-400/35 text-amber-200'
                : 'bg-red-500/15 border-red-400/35 text-red-200'
            }`}
          >
            {syncMessage.status === 'SUCCESS' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <div>
              <div className="font-semibold">{syncMessage.message}</div>
              {syncMessage.missing && syncMessage.missing.length > 0 && (
                <div className="mt-1 text-[11px] opacity-90">
                  Missing environment variable(s): <code className="font-mono">{syncMessage.missing.join(', ')}</code>
                </div>
              )}
            </div>
          </div>
        )}

        {logs.length > 0 && (
          <div className="text-[11px] text-slate-400 flex flex-wrap gap-x-6 gap-y-1 pt-1 border-t border-white/10">
            <span>Last Import: <strong className="text-slate-200">{logs[0].provider}</strong> ({logs[0].status})</span>
            <span>Records: <strong className="text-slate-200">{logs[0].records_imported}</strong></span>
            <span>Timestamp: <strong className="text-slate-200">{new Date(logs[0].created_at).toLocaleString()}</strong></span>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="navy-card rounded-2xl p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-400">Season:</label>
          <select
            value={season}
            onChange={(e) => setSeason(Number(e.target.value))}
            className="px-3 py-2 rounded-xl bg-[#060D1E] border border-white/15 text-xs font-bold text-[#F6E27A]"
          >
            <option value={2027}>IPL 2027 (Mini)</option>
            <option value={2026}>IPL 2026 (Mini)</option>
            <option value={2025}>IPL 2025 (Mega)</option>
            <option value={2024}>IPL 2024 (Mini)</option>
            <option value={2022}>IPL 2022 (Mega)</option>
          </select>
        </div>

        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="px-3 py-2 rounded-xl bg-[#060D1E] border border-white/15 text-xs text-white"
        >
          <option value="">All Roles</option>
          <option value="BATTER">Batter</option>
          <option value="WICKETKEEPER">Wicketkeeper</option>
          <option value="ALL_ROUNDER">All-Rounder</option>
          <option value="BOWLER">Bowler</option>
        </select>

        <select
          value={franchise}
          onChange={(e) => setFranchise(e.target.value)}
          className="px-3 py-2 rounded-xl bg-[#060D1E] border border-white/15 text-xs text-white"
        >
          <option value="">All Franchises</option>
          {franchises.map((f) => (
            <option key={f.code} value={f.code}>
              {f.code} — {f.name}
            </option>
          ))}
        </select>

        <div className="flex-1 min-w-[200px] flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchPlayers()}
              placeholder="Search player or country..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#060D1E] border border-white/15 text-xs text-white"
            />
          </div>
          <button
            onClick={fetchPlayers}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer"
          >
            Search
          </button>
        </div>
      </div>

      {/* Player Table */}
      <div className="navy-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0A142B] text-slate-300 border-b border-white/10 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3.5 px-4">Player</th>
                <th className="py-3.5 px-3">Role</th>
                <th className="py-3.5 px-3">Career Stats (T20 / T20I)</th>
                <th className="py-3.5 px-3">Status</th>
                {viewMode === 'CURRENT_POOL' ? (
                  <>
                    <th className="py-3.5 px-3">Season Pool Status</th>
                    <th className="py-3.5 px-3">Prev / Current Team</th>
                    <th className="py-3.5 px-3">Base / Ret. Price</th>
                    <th className="py-3.5 px-3">Auction Set</th>
                  </>
                ) : (
                  <th className="py-3.5 px-3">Historical Auction Records (Separate Archive)</th>
                )}
                <th className="py-3.5 px-4">Source & Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    Loading verified IPL {season} records...
                  </td>
                </tr>
              )}
              {!loading && players.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    No players matched your filters.
                  </td>
                </tr>
              )}
              {!loading &&
                players.map((p) => (
                  <tr key={p.id} className="hover:bg-white/[0.03] transition">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <PlayerAvatar
                          name={p.name}
                          photoUrl={p.photo_url}
                          role={p.playing_role}
                          nationality={p.nationality}
                          size="sm"
                        />
                        <div>
                          <div className="font-bold text-sm text-white">{p.name}</div>
                          <div className="text-[11px] text-slate-400">
                            {p.nationality} {p.is_overseas ? '• Overseas' : '• Indian'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-200">{roleLabel(p.playing_role)}</td>
                    <td className="py-3 px-3 text-[11px] text-slate-300">
                      {(() => {
                        const s = p.stats_json?.t20 || p.stats_json?.t20i;
                        const label = p.stats_json?.t20 ? 'T20' : 'T20I';
                        if (!s) return <span className="text-slate-500">—</span>;
                        return (
                          <div className="space-y-0.5">
                            <span className="font-semibold text-[#F6E27A]">{label}:</span>{' '}
                            <span>{s.matches || '-'}M</span>
                            {s.runs && <span> • {s.runs}R (Avg {s.batAvg || '-'})</span>}
                            {s.wickets && <span> • {s.wickets}W (Best {s.bestBowling || '-'})</span>}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          p.is_capped
                            ? 'bg-sky-500/15 text-sky-300 border border-sky-400/30'
                            : 'bg-purple-500/15 text-purple-300 border border-purple-400/30'
                        }`}
                      >
                        {p.is_capped ? 'Capped' : 'Uncapped'}
                      </span>
                    </td>
                    {viewMode === 'CURRENT_POOL' ? (
                      <>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              p.pre_auction_status === 'RETAINED' || p.pre_auction_status === 'TRADED'
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                                : 'bg-amber-500/15 text-amber-300 border border-amber-400/30'
                            }`}
                          >
                            {p.pre_auction_status}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            {p.current_franchise_code || p.previous_franchise_code ? (
                              <FranchiseBadge
                                code={(p.current_franchise_code || p.previous_franchise_code)!}
                                size="xs"
                              />
                            ) : (
                              <span className="text-slate-500">—</span>
                            )}
                            <span className="text-slate-300">
                              {p.current_franchise_code || p.previous_franchise_code || 'Free Agent'}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono-num font-semibold text-[#F6E27A]">
                          {p.retention_price_cr
                            ? `${formatMoneyCr(p.retention_price_cr)} (Ret)`
                            : formatMoneyCr(p.base_price_cr)}
                        </td>
                        <td className="py-3 px-3 text-slate-400">{p.auction_set}</td>
                      </>
                    ) : (
                      <td className="py-3 px-3">
                        {p.history.length === 0 ? (
                          <span className="text-slate-500">No archived auction transaction</span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {p.history.map((h) => (
                              <span
                                key={h.id}
                                className="px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px] text-slate-200"
                              >
                                <strong className="text-[#F6E27A]">{h.season_year}</strong>:{' '}
                                {h.acquisition_type === 'UNSOLD'
                                  ? 'Unsold'
                                  : `${h.franchise_code || '-'} (${formatMoneyCr(h.final_price_cr)} • ${h.acquisition_type})`}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                    )}
                    <td className="py-3 px-4 text-[11px] text-slate-400">
                      <a
                        href={p.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-slate-300 hover:text-[#F6E27A]"
                      >
                        iplt20.com <ExternalLink className="w-3 h-3" />
                      </a>
                      <div className="text-[10px] text-slate-500">
                        {new Date(p.last_updated).toLocaleDateString()}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
