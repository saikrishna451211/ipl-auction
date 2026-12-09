import crypto from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { pool } from '../db/pool.js';
import { env } from '../config/env.js';

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string | null;
  authProvider?: 'email' | 'google' | 'both';
  createdAt: string;
}

const googleClient = new OAuth2Client();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export async function signupWithEmail(params: {
  email: string;
  displayName: string;
  password: string;
}): Promise<{ token: string; user: AuthUser }> {
  const email = params.email.trim().toLowerCase();
  const displayName = params.displayName.trim();

  if (!email.includes('@') || email.length < 5) {
    throw new Error('Please enter a valid email address.');
  }
  if (displayName.length < 2) {
    throw new Error('Display name must be at least 2 characters.');
  }
  if (params.password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const existing = await pool.query('SELECT 1 FROM users WHERE email = $1', [email]);
  if ((existing.rowCount ?? 0) > 0) {
    throw new Error('An account with this email already exists. Please log in with your email.');
  }

  const passwordHash = hashPassword(params.password);
  const userRes = await pool.query<{
    id: string;
    email: string;
    display_name: string;
    created_at: string;
  }>(
    `INSERT INTO users (email, display_name, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, email, display_name, created_at`,
    [email, displayName, passwordHash]
  );
  const row = userRes.rows[0];
  const token = crypto.randomBytes(32).toString('hex');
  await pool.query('INSERT INTO user_sessions (token, user_id) VALUES ($1, $2)', [token, row.id]);

  return {
    token,
    user: {
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      avatarUrl: null,
      authProvider: 'email',
      createdAt: row.created_at,
    },
  };
}

export async function loginWithEmail(params: {
  email: string;
  password: string;
}): Promise<{ token: string; user: AuthUser }> {
  const email = params.email.trim().toLowerCase();
  const userRes = await pool.query<{
    id: string;
    email: string;
    display_name: string;
    password_hash: string | null;
    avatar_url: string | null;
    auth_provider: 'email' | 'google' | 'both';
    created_at: string;
  }>(
    'SELECT id, email, display_name, password_hash, avatar_url, auth_provider, created_at FROM users WHERE email = $1',
    [email]
  );

  const row = userRes.rows[0];
  if (!row) {
    throw new Error('Invalid email or password.');
  }
  if (!row.password_hash) {
    throw new Error('This account uses Google Sign-In. Please click "Continue with Google" to log in.');
  }
  if (!verifyPassword(params.password, row.password_hash)) {
    throw new Error('Invalid email or password.');
  }

  await pool.query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [row.id]);
  const token = crypto.randomBytes(32).toString('hex');
  await pool.query('INSERT INTO user_sessions (token, user_id) VALUES ($1, $2)', [token, row.id]);

  return {
    token,
    user: {
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      authProvider: row.auth_provider,
      createdAt: row.created_at,
    },
  };
}

export async function loginWithGoogleIdToken(idToken: string): Promise<{ token: string; user: AuthUser }> {
  if (!env.googleClientId) {
    throw new Error('Google Sign-In is not configured on this server (missing GOOGLE_CLIENT_ID).');
  }

  const ticket = await googleClient.verifyIdToken({
    idToken,
    audience: env.googleClientId,
  });
  const payload = ticket.getPayload();
  if (!payload || !payload.email || !payload.email_verified || !payload.sub) {
    throw new Error('Google account verification failed or email is unverified.');
  }

  const googleSub = payload.sub;
  const email = payload.email.trim().toLowerCase();
  const displayName = (payload.name || email.split('@')[0] || 'Player').trim().slice(0, 60);
  const avatarUrl = payload.picture || null;

  const existingRes = await pool.query<{
    id: string;
    email: string;
    display_name: string;
    password_hash: string | null;
    created_at: string;
  }>('SELECT id, email, display_name, password_hash, created_at FROM users WHERE google_sub = $1 OR email = $2 LIMIT 1', [
    googleSub,
    email,
  ]);

  let userRow: {
    id: string;
    email: string;
    display_name: string;
    avatar_url: string | null;
    auth_provider: 'email' | 'google' | 'both';
    created_at: string;
  };

  if (existingRes.rows[0]) {
    const existing = existingRes.rows[0];
    const nextProvider = existing.password_hash ? 'both' : 'google';
    const updRes = await pool.query(
      `UPDATE users
       SET google_sub = $1,
           avatar_url = COALESCE($2, avatar_url),
           auth_provider = $3,
           last_login_at = NOW()
       WHERE id = $4
       RETURNING id, email, display_name, avatar_url, auth_provider, created_at`,
      [googleSub, avatarUrl, nextProvider, existing.id]
    );
    userRow = updRes.rows[0];
  } else {
    const insRes = await pool.query(
      `INSERT INTO users (email, display_name, password_hash, google_sub, auth_provider, avatar_url)
       VALUES ($1, $2, NULL, $3, 'google', $4)
       RETURNING id, email, display_name, avatar_url, auth_provider, created_at`,
      [email, displayName, googleSub, avatarUrl]
    );
    userRow = insRes.rows[0];
  }

  const token = crypto.randomBytes(32).toString('hex');
  await pool.query('INSERT INTO user_sessions (token, user_id) VALUES ($1, $2)', [token, userRow.id]);

  return {
    token,
    user: {
      id: userRow.id,
      email: userRow.email,
      displayName: userRow.display_name,
      avatarUrl: userRow.avatar_url,
      authProvider: userRow.auth_provider,
      createdAt: userRow.created_at,
    },
  };
}

export async function getUserByToken(token: string | undefined | null): Promise<AuthUser | null> {
  if (!token) return null;
  const res = await pool.query<{
    id: string;
    email: string;
    display_name: string;
    avatar_url: string | null;
    auth_provider: 'email' | 'google' | 'both';
    created_at: string;
  }>(
    `SELECT u.id, u.email, u.display_name, u.avatar_url, u.auth_provider, u.created_at
     FROM user_sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token = $1 AND s.expires_at > NOW()`,
    [token]
  );
  const row = res.rows[0];
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    authProvider: row.auth_provider,
    createdAt: row.created_at,
  };
}

export async function logoutToken(token: string | undefined | null): Promise<void> {
  if (!token) return;
  await pool.query('DELETE FROM user_sessions WHERE token = $1', [token]);
}
