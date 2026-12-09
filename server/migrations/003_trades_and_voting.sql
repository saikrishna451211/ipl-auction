-- Migration 003: Player Trading Window, Majority End-Trade Voting, and Next-Pool Voting

ALTER TABLE auction_rooms DROP CONSTRAINT IF EXISTS auction_rooms_status_check;
ALTER TABLE auction_rooms
  ADD CONSTRAINT auction_rooms_status_check
  CHECK (status IN ('LOBBY', 'TRADING', 'RETENTION', 'LIVE', 'PAUSED', 'COMPLETED'));

ALTER TABLE auction_rooms
  ADD COLUMN IF NOT EXISTS trade_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS trade_duration_seconds INTEGER NOT NULL DEFAULT 120,
  ADD COLUMN IF NOT EXISTS current_auction_set VARCHAR(60);

CREATE TABLE IF NOT EXISTS room_trades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES auction_rooms(id) ON DELETE CASCADE,
  proposer_franchise_code VARCHAR(10) NOT NULL REFERENCES franchises(code),
  target_franchise_code VARCHAR(10) NOT NULL REFERENCES franchises(code),
  trade_type VARCHAR(20) NOT NULL CHECK (trade_type IN ('ALL_CASH', 'PLAYER_SWAP')),
  offered_player_id UUID REFERENCES players(id) ON DELETE CASCADE,
  requested_player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  cash_adjustment_cr NUMERIC(10, 2) NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED')),
  created_by_participant_id UUID REFERENCES room_participants(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_room_trades_room ON room_trades (room_id, created_at DESC);

CREATE TABLE IF NOT EXISTS room_trade_end_votes (
  room_id UUID NOT NULL REFERENCES auction_rooms(id) ON DELETE CASCADE,
  participant_id UUID NOT NULL REFERENCES room_participants(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (room_id, participant_id)
);

CREATE TABLE IF NOT EXISTS room_pool_votes (
  room_id UUID NOT NULL REFERENCES auction_rooms(id) ON DELETE CASCADE,
  participant_id UUID NOT NULL REFERENCES room_participants(id) ON DELETE CASCADE,
  auction_set VARCHAR(60) NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (room_id, participant_id)
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE room_trades; EXCEPTION WHEN duplicate_object THEN NULL; END;
    BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE room_trade_end_votes; EXCEPTION WHEN duplicate_object THEN NULL; END;
    BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE room_pool_votes; EXCEPTION WHEN duplicate_object THEN NULL; END;
  END IF;
END $$;
