-- Migration 006: Pool Voting/2-Min Preview, Last 25 User Auction History, Same-Room Restart, and Judiciary Room Ban & Voting

ALTER TABLE auction_rooms DROP CONSTRAINT IF EXISTS auction_rooms_status_check;
ALTER TABLE auction_rooms
  ADD CONSTRAINT auction_rooms_status_check
  CHECK (status IN (
    'LOBBY', 'RETENTION', 'TRADING', 'READY_TO_START',
    'POOL_VOTING', 'POOL_PREVIEW',
    'LIVE', 'PAUSED', 'JUDICIARY',
    'NOMINATIONS', 'NOMINATION_READY', 'COMPLETED'
  ));

ALTER TABLE auction_rooms
  ADD COLUMN IF NOT EXISTS pool_vote_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS pool_preview_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS pool_preview_duration_seconds INTEGER NOT NULL DEFAULT 120,
  ADD COLUMN IF NOT EXISTS auction_round_number INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS judiciary_previous_status VARCHAR(30);

ALTER TABLE room_participants
  ADD COLUMN IF NOT EXISTS is_banned BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS banned_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS user_auction_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  room_id UUID REFERENCES auction_rooms(id) ON DELETE SET NULL,
  room_code VARCHAR(16) NOT NULL,
  room_title VARCHAR(160) NOT NULL,
  auction_round_number INTEGER NOT NULL DEFAULT 1,
  season_year INTEGER NOT NULL,
  auction_type VARCHAR(20) NOT NULL,
  franchise_code VARCHAR(10),
  final_rank INTEGER,
  squad_count INTEGER NOT NULL DEFAULT 0,
  squad_rating NUMERIC(5,2) NOT NULL DEFAULT 0,
  playing_xi_rating NUMERIC(5,2) NOT NULL DEFAULT 0,
  combined_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  remaining_purse_cr NUMERIC(10,2) NOT NULL DEFAULT 0,
  players_acquired_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, room_id, auction_round_number)
);

CREATE INDEX IF NOT EXISTS idx_user_auction_history_user_time
  ON user_auction_history (user_id, completed_at DESC);

CREATE TABLE IF NOT EXISTS room_judiciary_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES auction_rooms(id) ON DELETE CASCADE,
  initiated_by_participant_id UUID NOT NULL REFERENCES room_participants(id) ON DELETE CASCADE,
  target_participant_id UUID NOT NULL REFERENCES room_participants(id) ON DELETE CASCADE,
  target_display_name VARCHAR(60) NOT NULL,
  target_franchise_code VARCHAR(10),
  previous_status VARCHAR(30) NOT NULL,
  status VARCHAR(25) NOT NULL CHECK (status IN ('HOST_REPORT', 'VOTING', 'BANNED', 'DISMISSED')),
  report_text TEXT NOT NULL DEFAULT '',
  report_voice_data TEXT,
  report_expires_at TIMESTAMPTZ NOT NULL,
  vote_expires_at TIMESTAMPTZ,
  decision_reason VARCHAR(60),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_judiciary_room_created
  ON room_judiciary_cases (room_id, created_at DESC);

CREATE TABLE IF NOT EXISTS room_judiciary_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES room_judiciary_cases(id) ON DELETE CASCADE,
  participant_id UUID NOT NULL REFERENCES room_participants(id) ON DELETE CASCADE,
  vote VARCHAR(15) NOT NULL CHECK (vote IN ('SUPPORT', 'OPPOSE')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (case_id, participant_id)
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE user_auction_history; EXCEPTION WHEN duplicate_object THEN NULL; END;
    BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE room_judiciary_cases; EXCEPTION WHEN duplicate_object THEN NULL; END;
    BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE room_judiciary_votes; EXCEPTION WHEN duplicate_object THEN NULL; END;
  END IF;
END $$;
