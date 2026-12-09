-- Migration 005: Live Chat, Player Nominations Window (6-min timer), and Playing XI + Team Analyzer

ALTER TABLE auction_rooms DROP CONSTRAINT IF EXISTS auction_rooms_status_check;
ALTER TABLE auction_rooms
  ADD CONSTRAINT auction_rooms_status_check
  CHECK (status IN (
    'LOBBY', 'RETENTION', 'TRADING', 'READY_TO_START',
    'LIVE', 'PAUSED', 'NOMINATIONS', 'NOMINATION_READY', 'COMPLETED'
  ));

ALTER TABLE auction_rooms
  ADD COLUMN IF NOT EXISTS nomination_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS nomination_duration_seconds INTEGER NOT NULL DEFAULT 360,
  ADD COLUMN IF NOT EXISTS nomination_round INTEGER NOT NULL DEFAULT 0;

ALTER TABLE room_franchises
  ADD COLUMN IF NOT EXISTS nomination_submitted BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS room_nominations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES auction_rooms(id) ON DELETE CASCADE,
  nomination_round INTEGER NOT NULL DEFAULT 1,
  franchise_code VARCHAR(10) NOT NULL REFERENCES franchises(code),
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (room_id, nomination_round, franchise_code, player_id)
);

CREATE INDEX IF NOT EXISTS idx_nominations_room_round ON room_nominations (room_id, nomination_round);

CREATE TABLE IF NOT EXISTS room_playing_xis (
  room_id UUID NOT NULL REFERENCES auction_rooms(id) ON DELETE CASCADE,
  franchise_code VARCHAR(10) NOT NULL REFERENCES franchises(code),
  player_ids UUID[] NOT NULL DEFAULT '{}',
  captain_player_id UUID,
  selection_mode VARCHAR(10) NOT NULL DEFAULT 'MANUAL' CHECK (selection_mode IN ('MANUAL', 'AI')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (room_id, franchise_code)
);

CREATE TABLE IF NOT EXISTS room_chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES auction_rooms(id) ON DELETE CASCADE,
  participant_id UUID REFERENCES room_participants(id) ON DELETE SET NULL,
  display_name VARCHAR(60) NOT NULL,
  franchise_code VARCHAR(10),
  message_type VARCHAR(20) NOT NULL CHECK (message_type IN ('TEXT', 'VOICE', 'EMOJI', 'GIF', 'STICKER')),
  content TEXT NOT NULL DEFAULT '',
  media_data TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_room_created ON room_chat_messages (room_id, created_at DESC);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE room_nominations; EXCEPTION WHEN duplicate_object THEN NULL; END;
    BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE room_playing_xis; EXCEPTION WHEN duplicate_object THEN NULL; END;
    BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE room_chat_messages; EXCEPTION WHEN duplicate_object THEN NULL; END;
  END IF;
END $$;
