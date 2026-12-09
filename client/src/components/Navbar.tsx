import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Gavel, Database, PlusCircle, Users, Trophy, LogOut, History } from 'lucide-react';
import { loadLastRoomSession } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export const Navbar: React.FC = () => {
  const location = useLocation();
  const lastSession = loadLastRoomSession();
  const { user, logout } = useAuth();

  const navLinks = [
    { to: '/', label: 'Arena', icon: Trophy },
    { to: '/create', label: 'Host Auction', icon: PlusCircle },
    { to: '/join', label: 'Join Room', icon: Users },
    { to: '/database', label: 'IPL Database', icon: Database },
    { to: '/history', label: 'Last 25 Auctions', icon: History },
  ];

  return (
    <header className="sticky top-0 z-40 backdrop-blur-md bg-[#060D1E]/90 border-b border-[#D4AF37]/25">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-xl gold-gradient flex items-center justify-center shadow-lg shadow-[#D4AF37]/20">
            <Gavel className="w-5 h-5 text-[#060D1E]" />
          </div>
          <div>
            <div className="font-display font-bold text-sm sm:text-base tracking-wider gold-text leading-tight">
              IPL AUCTION SIMULATOR
            </div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-slate-400">
              Official Rules • Real-Time Arena
            </div>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-1.5">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`px-3.5 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition ${
                  active
                    ? 'bg-[#D4AF37]/15 text-[#F6E27A] border border-[#D4AF37]/40'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
          {lastSession && (
            <Link
              to={`/room/${lastSession.roomCode}`}
              className="ml-2 px-3.5 py-2 rounded-lg text-xs font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-400/35 hover:bg-emerald-500/25 transition"
            >
              Rejoin {lastSession.roomCode}
            </Link>
          )}
          {user && (
            <div className="ml-3 pl-3 border-l border-white/15 flex items-center gap-2.5">
              {user.avatarUrl && (
                <img
                  src={user.avatarUrl}
                  alt={user.displayName}
                  className="w-7 h-7 rounded-full border border-[#D4AF37]/50 object-cover"
                />
              )}
              <div className="text-right leading-tight">
                <div className="text-xs font-bold text-white">{user.displayName}</div>
                <div className="text-[10px] text-slate-400">{user.email}</div>
              </div>
              <button
                onClick={logout}
                title="Sign out"
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </nav>

        <div className="flex md:hidden items-center gap-2">
          {lastSession && (
            <Link
              to={`/room/${lastSession.roomCode}`}
              className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40"
            >
              {lastSession.roomCode}
            </Link>
          )}
          <Link
            to="/create"
            className="px-3 py-1.5 rounded-lg text-xs font-bold gold-gradient text-[#060D1E]"
          >
            Host
          </Link>
          <Link
            to="/join"
            className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#D4AF37]/40 text-[#F6E27A]"
          >
            Join
          </Link>
          {user && (
            <button
              onClick={logout}
              title="Sign out"
              className="p-1.5 rounded-lg bg-white/5 text-slate-300"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
