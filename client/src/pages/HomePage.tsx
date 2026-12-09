import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Gavel,
  Users,
  ShieldCheck,
  Sparkles,
  Database,
  ArrowRight,
  Sliders,
  Trophy,
  RefreshCw,
  History,
} from 'lucide-react';
import { apiRequest, loadLastRoomSession } from '../lib/api';
import type { Franchise, Ruleset } from '../types/auction';
import { FranchiseBadge } from '../components/FranchiseBadge';
import { formatMoneyCr } from '../types/auction';

export const HomePage: React.FC = () => {
  const [franchises, setFranchises] = useState<Franchise[]>([]);
  const [rulesets, setRulesets] = useState<Ruleset[]>([]);
  const [health, setHealth] = useState<{
    ok: boolean;
    database?: { supabaseConfigured: boolean };
    integrations?: Record<string, boolean>;
  } | null>(null);
  const lastSession = loadLastRoomSession();

  useEffect(() => {
    apiRequest<{ franchises: Franchise[] }>('/franchises')
      .then((d) => setFranchises(d.franchises))
      .catch(() => {});
    apiRequest<{ rulesets: Ruleset[] }>('/rulesets')
      .then((d) => setRulesets(d.rulesets))
      .catch(() => {});
    apiRequest<{ ok: boolean; database?: { supabaseConfigured: boolean }; integrations?: Record<string, boolean> }>('/health')
      .then(setHealth)
      .catch(() => {});
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-12">
      {/* Reconnect Banner */}
      {lastSession && (
        <div className="navy-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-emerald-400/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">
                Active Session Found — Room <span className="font-mono-num text-emerald-300">{lastSession.roomCode}</span>
              </div>
              <div className="text-xs text-slate-400">
                Signed in as <span className="text-slate-200 font-medium">{lastSession.displayName}</span> (Instant reconnect, no login required)
              </div>
            </div>
          </div>
          <Link
            to={`/room/${lastSession.roomCode}`}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#060D1E] font-bold text-sm flex items-center gap-2 transition"
          >
            Rejoin Auction Room <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}

      {/* Hero Section */}
      <section className="navy-card-strong rounded-3xl p-6 sm:p-10 lg:p-12 relative overflow-hidden">
        <div className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-[#D4AF37]/10 blur-3xl pointer-events-none" />
        <div className="absolute -left-24 -bottom-24 w-80 h-80 rounded-full bg-blue-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#F6E27A] text-xs font-semibold uppercase tracking-widest">
            <Sparkles className="w-3.5 h-3.5" />
            Official BCCI / IPL Auction Engine (2022 – 2027)
          </div>

          <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
            Command the <span className="gold-text">IPL Auction Table</span> in Real Time
          </h1>

          <p className="text-slate-300 text-base sm:text-lg leading-relaxed">
            Host Mega, Mini, or Custom IPL auctions with verified BCCI rulesets, official retention salary slabs,
            two-step 2025 RTM hikes, server-authoritative bidding transactions, and zero-login multiplayer room codes.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <Link
              to="/create"
              className="px-6 py-3.5 rounded-xl gold-gradient text-[#060D1E] font-extrabold text-sm sm:text-base flex items-center gap-2 shadow-xl shadow-[#D4AF37]/25 hover:brightness-110 transition"
            >
              <Gavel className="w-5 h-5" />
              Create New Auction
            </Link>
            <Link
              to="/join"
              className="px-6 py-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-[#D4AF37]/45 text-[#F6E27A] font-bold text-sm sm:text-base flex items-center gap-2 transition"
            >
              <Users className="w-5 h-5" />
              Join via Room Code
            </Link>
            <Link
              to="/database"
              className="px-5 py-3.5 rounded-xl bg-slate-900/70 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold text-sm flex items-center gap-2 transition"
            >
              <Database className="w-4 h-4 text-[#D4AF37]" />
              Browse IPL Database
            </Link>
            <Link
              to="/history"
              className="px-5 py-3.5 rounded-xl bg-slate-900/70 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold text-sm flex items-center gap-2 transition"
            >
              <History className="w-4 h-4 text-emerald-300" />
              My Last 25 Auctions
            </Link>
          </div>

          <div className="pt-4 flex flex-wrap items-center gap-6 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${health?.ok ? 'bg-emerald-400' : 'bg-amber-400'}`} />
              PostgreSQL {health?.ok ? 'Connected' : 'Connecting...'}
            </span>
            <span className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${health?.database?.supabaseConfigured ? 'bg-emerald-400' : 'bg-slate-500'}`} />
              Supabase Realtime {health?.database?.supabaseConfigured ? 'Active' : 'Socket.IO Local Active'}
            </span>
            <span>Email Account History (Last 25 Auctions Saved)</span>
          </div>
        </div>
      </section>

      {/* Three Auction Modes */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="navy-card rounded-2xl p-6 space-y-3">
          <div className="w-11 h-11 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#F6E27A]">
            <Trophy className="w-5 h-5" />
          </div>
          <h2 className="font-display text-lg font-bold text-white">Mega Auction</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Full squad rebuilds (IPL 2025 & 2022). Includes official retention salary slabs (₹18/14/11/18/14 Cr + ₹4 Cr uncapped),
            capped/uncapped limits, and authentic 2025 RTM counter-bid hike mechanics.
          </p>
        </div>

        <div className="navy-card rounded-2xl p-6 space-y-3">
          <div className="w-11 h-11 rounded-xl bg-sky-500/15 border border-sky-400/35 flex items-center justify-center text-sky-300">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h2 className="font-display text-lg font-bold text-white">Mini Auction</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Season fine-tuning (IPL 2024, 2026 Abu Dhabi, 2027 Goa). Automatically loads pre-auction retained/traded squads,
            exact remaining franchise purses, and open slot constraints with no RTM cards.
          </p>
        </div>

        <div className="navy-card rounded-2xl p-6 space-y-3">
          <div className="w-11 h-11 rounded-xl bg-purple-500/15 border border-purple-400/35 flex items-center justify-center text-purple-300">
            <Sliders className="w-5 h-5" />
          </div>
          <h2 className="font-display text-lg font-bold text-white">Custom Auction</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Configure custom purse budgets, squad limits, overseas caps, retention/RTM allowances, bid increments,
            shot-clock timers, auction order, and player pool filters.
          </p>
        </div>
      </section>

      {/* Ten Official Franchises */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">10 Official IPL Franchises</h2>
            <p className="text-sm text-slate-400">Assign human players or enable budget-aware AI auto-bidders per franchise.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
          {franchises.map((f) => (
            <div
              key={f.code}
              className="navy-card rounded-xl p-4 flex items-center gap-3 hover:border-[#D4AF37]/50 transition"
            >
              <FranchiseBadge code={f.code} primaryColor={f.primary_color} secondaryColor={f.secondary_color} />
              <div className="min-w-0">
                <div className="font-bold text-sm text-white truncate">{f.short_name}</div>
                <div className="text-[11px] text-slate-400 truncate">{f.city}</div>
                <div className="text-[10px] text-[#F6E27A] font-semibold mt-0.5">
                  {f.titles_won > 0 ? `${f.titles_won}x Champions` : 'Contender'}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Season Rulesets Preview */}
      {rulesets.length > 0 && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">Verified Season Rulesets</h2>
            <p className="text-sm text-slate-400">Each season enforces its own authentic BCCI regulations without cross-season leakage.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {rulesets.map((r) => (
              <div key={r.id} className="navy-card rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#D4AF37]/20 text-[#F6E27A] border border-[#D4AF37]/40">
                    IPL {r.season_year} • {r.auction_type}
                  </span>
                  <span className="font-mono-num text-xs font-bold text-emerald-300">
                    Purse: {formatMoneyCr(r.base_purse_cr)}
                  </span>
                </div>
                <h3 className="font-bold text-sm text-white">{r.name}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{r.description}</p>
                <div className="pt-2 border-t border-white/10 grid grid-cols-3 gap-2 text-[11px] text-slate-300">
                  <div>
                    <div className="text-slate-500">Squad</div>
                    <div className="font-semibold">{r.min_squad_size}–{r.max_squad_size}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Max OS</div>
                    <div className="font-semibold">{r.max_overseas}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">RTM</div>
                    <div className="font-semibold">{r.rtm_enabled ? r.rtm_mode : 'None'}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
