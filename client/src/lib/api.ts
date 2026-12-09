import { io, type Socket } from 'socket.io-client';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const configuredApiUrl = (import.meta.env.VITE_API_URL as string) || '';
const isBrowserLocalHost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
const pointsToLocal =
  configuredApiUrl.includes('localhost') || configuredApiUrl.includes('127.0.0.1');

export const API_BASE = !isBrowserLocalHost && pointsToLocal ? '' : configuredApiUrl;

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

let supabase: SupabaseClient | null = null;
export function getBrowserSupabase(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  if (!supabase) {
    supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return supabase;
}

export interface StoredRoomSession {
  roomId: string;
  roomCode: string;
  participantId: string;
  sessionToken: string;
  displayName: string;
}

const SESSION_KEY_PREFIX = 'ipl_auction_session_';
const LAST_ROOM_KEY = 'ipl_auction_last_room';
const AUTH_TOKEN_KEY = 'ipl_auth_token';

export function saveAuthToken(token: string) {
  localStorage.setItem(AUTH_TOKEN_KEY, token);
}

export function loadAuthToken(): string | null {
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

export function clearAuthToken() {
  localStorage.removeItem(AUTH_TOKEN_KEY);
}

export function saveRoomSession(session: StoredRoomSession) {
  localStorage.setItem(`${SESSION_KEY_PREFIX}${session.roomCode.toUpperCase()}`, JSON.stringify(session));
  localStorage.setItem(LAST_ROOM_KEY, JSON.stringify(session));
}

export function loadRoomSession(roomCode: string): StoredRoomSession | null {
  try {
    const raw = localStorage.getItem(`${SESSION_KEY_PREFIX}${roomCode.toUpperCase()}`);
    return raw ? (JSON.parse(raw) as StoredRoomSession) : null;
  } catch {
    return null;
  }
}

export function loadLastRoomSession(): StoredRoomSession | null {
  try {
    const raw = localStorage.getItem(LAST_ROOM_KEY);
    return raw ? (JSON.parse(raw) as StoredRoomSession) : null;
  } catch {
    return null;
  }
}

export async function apiRequest<T>(path: string, options?: RequestInit): Promise<T> {
  const url = `${API_BASE}/api${path}`;
  const authToken = loadAuthToken();
  const resp = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...(options?.headers || {}),
    },
    ...options,
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${resp.status})`);
  }
  return data as T;
}

export function createAuctionSocket(): Socket {
  const socketTarget = API_BASE || window.location.origin;
  return io(socketTarget, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 20,
    reconnectionDelay: 1000,
  });
}
