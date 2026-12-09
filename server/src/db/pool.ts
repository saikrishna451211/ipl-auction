import pg from 'pg';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env, isSupabaseConfigured } from '../config/env.js';

const { Pool } = pg;

const isLocalDb =
  env.databaseUrl.includes('localhost') ||
  env.databaseUrl.includes('127.0.0.1') ||
  env.databaseUrl.includes('@postgres:');

export const pool = new Pool({
  connectionString: env.databaseUrl,
  ssl: isLocalDb ? false : { rejectUnauthorized: false },
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err);
});

export async function withTransaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

let supabaseClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!supabaseClient) {
    supabaseClient = createClient(
      env.supabaseUrl,
      env.supabaseServiceRoleKey || env.supabaseAnonKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );
  }
  return supabaseClient;
}

export async function checkDatabaseHealth(): Promise<{ ok: boolean; version?: string; supabaseConfigured: boolean }> {
  try {
    const res = await pool.query('SELECT version()');
    return {
      ok: true,
      version: res.rows[0]?.version,
      supabaseConfigured: isSupabaseConfigured(),
    };
  } catch {
    return {
      ok: false,
      supabaseConfigured: isSupabaseConfigured(),
    };
  }
}
