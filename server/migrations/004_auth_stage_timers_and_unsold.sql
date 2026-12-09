-- Migration 004: Email Auth Users/Sessions, 5-Min Retention Timer, Ready Stage, and Automatic Unsold Accelerated Round

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  display_name VARCHAR(60) NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_sessions (
  token VARCHAR(128) PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + interval '30 days')
);

ALTER TABLE room_participants
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE auction_rooms DROP CONSTRAINT IF EXISTS auction_rooms_status_check;
ALTER TABLE auction_rooms
  ADD CONSTRAINT auction_rooms_status_check
  CHECK (status IN ('LOBBY', 'RETENTION', 'TRADING', 'READY_TO_START', 'LIVE', 'PAUSED', 'COMPLETED'));

ALTER TABLE auction_rooms
  ADD COLUMN IF NOT EXISTS retention_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS retention_duration_seconds INTEGER NOT NULL DEFAULT 300,
  ADD COLUMN IF NOT EXISTS accelerated_round_done BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE auction_rooms
  ALTER COLUMN trade_duration_seconds SET DEFAULT 300;
