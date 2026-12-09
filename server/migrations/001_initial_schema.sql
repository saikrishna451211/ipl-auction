-- IPL Auction Simulator: Core PostgreSQL Schema
-- Compatible with PostgreSQL 16+ and Supabase PostgreSQL

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Ten Official IPL Franchises
CREATE TABLE IF NOT EXISTS franchises (
  code VARCHAR(10) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  short_name VARCHAR(20) NOT NULL,
  city VARCHAR(60) NOT NULL,
  home_stadium VARCHAR(120) NOT NULL,
  primary_color VARCHAR(20) NOT NULL,
  secondary_color VARCHAR(20) NOT NULL,
  accent_color VARCHAR(20) NOT NULL,
  titles_won INTEGER NOT NULL DEFAULT 0,
  title_years TEXT[] NOT NULL DEFAULT '{}',
  founded_year INTEGER NOT NULL,
  source_name VARCHAR(120) NOT NULL,
  source_url TEXT NOT NULL,
  last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Season-Specific Official IPL Rulesets (Never mix rules across seasons)
CREATE TABLE IF NOT EXISTS season_rulesets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_year INTEGER NOT NULL,
  auction_type VARCHAR(20) NOT NULL CHECK (auction_type IN ('MEGA', 'MINI', 'CUSTOM')),
  name VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  base_purse_cr NUMERIC(10, 2) NOT NULL,
  min_squad_size INTEGER NOT NULL,
  max_squad_size INTEGER NOT NULL,
  max_overseas INTEGER NOT NULL,
  max_retentions INTEGER NOT NULL,
  max_capped_retentions INTEGER,
  max_uncapped_retentions INTEGER,
  max_overseas_retentions INTEGER,
  retention_slabs_json JSONB NOT NULL,
  rtm_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  rtm_mode VARCHAR(30) NOT NULL DEFAULT 'NONE' CHECK (rtm_mode IN ('NONE', 'CLASSIC_MATCH', 'IPL_2025_HIKE')),
  rtm_max_combined_with_retentions INTEGER NOT NULL DEFAULT 0,
  bid_increments_json JSONB NOT NULL,
  base_price_tiers_cr JSONB NOT NULL,
  default_timer_seconds INTEGER NOT NULL DEFAULT 15,
  match_fee_lakhs NUMERIC(10, 2) NOT NULL DEFAULT 0,
  source_name VARCHAR(120) NOT NULL,
  source_url TEXT NOT NULL,
  last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (season_year, auction_type)
);

-- 3. Master Players Catalog
CREATE TABLE IF NOT EXISTS players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(120) UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  nationality VARCHAR(60) NOT NULL,
  is_overseas BOOLEAN NOT NULL DEFAULT FALSE,
  playing_role VARCHAR(30) NOT NULL CHECK (playing_role IN ('BATTER', 'BOWLER', 'ALL_ROUNDER', 'WICKETKEEPER')),
  batting_style VARCHAR(60),
  bowling_style VARCHAR(60),
  age INTEGER,
  is_capped BOOLEAN NOT NULL DEFAULT TRUE,
  photo_url TEXT,
  stats_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_name VARCHAR(120) NOT NULL,
  source_url TEXT NOT NULL,
  last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_players_name ON players (name);
CREATE INDEX IF NOT EXISTS idx_players_role ON players (playing_role);

-- 4. Historical Auction Records (Strictly separated from current season pools)
CREATE TABLE IF NOT EXISTS historical_auction_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  season_year INTEGER NOT NULL,
  franchise_code VARCHAR(10) REFERENCES franchises(code),
  previous_franchise_code VARCHAR(10) REFERENCES franchises(code),
  acquisition_type VARCHAR(20) NOT NULL CHECK (acquisition_type IN ('RETAINED', 'AUCTION_BUY', 'RTM', 'TRADED', 'UNSOLD')),
  base_price_cr NUMERIC(10, 2),
  final_price_cr NUMERIC(10, 2) NOT NULL DEFAULT 0,
  is_capped_at_auction BOOLEAN NOT NULL DEFAULT TRUE,
  auction_set VARCHAR(60),
  notes TEXT,
  source_name VARCHAR(120) NOT NULL,
  source_url TEXT NOT NULL,
  last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (player_id, season_year, acquisition_type)
);

CREATE INDEX IF NOT EXISTS idx_hist_season ON historical_auction_records (season_year);
CREATE INDEX IF NOT EXISTS idx_hist_player ON historical_auction_records (player_id);

-- 5. Current / Season-Specific Player Pools & Pre-Auction Squad Snapshots
CREATE TABLE IF NOT EXISTS season_player_pools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_year INTEGER NOT NULL,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  previous_franchise_code VARCHAR(10) REFERENCES franchises(code),
  current_franchise_code VARCHAR(10) REFERENCES franchises(code),
  pre_auction_status VARCHAR(20) NOT NULL CHECK (pre_auction_status IN ('AVAILABLE', 'RETAINED', 'RELEASED', 'TRADED')),
  retention_price_cr NUMERIC(10, 2),
  base_price_cr NUMERIC(10, 2) NOT NULL,
  auction_set VARCHAR(60) NOT NULL,
  set_order INTEGER NOT NULL DEFAULT 100,
  is_capped BOOLEAN NOT NULL DEFAULT TRUE,
  source_name VARCHAR(120) NOT NULL,
  source_url TEXT NOT NULL,
  last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (season_year, player_id)
);

CREATE INDEX IF NOT EXISTS idx_pool_season ON season_player_pools (season_year);
CREATE INDEX IF NOT EXISTS idx_pool_status ON season_player_pools (season_year, pre_auction_status);

-- 6. Season Franchise Pre-Auction Purse Snapshots (for Mini Auctions like 2024, 2026, 2027)
CREATE TABLE IF NOT EXISTS season_franchise_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_year INTEGER NOT NULL,
  franchise_code VARCHAR(10) NOT NULL REFERENCES franchises(code),
  total_purse_cr NUMERIC(10, 2) NOT NULL,
  retained_spent_cr NUMERIC(10, 2) NOT NULL DEFAULT 0,
  remaining_purse_cr NUMERIC(10, 2) NOT NULL,
  retained_players_count INTEGER NOT NULL DEFAULT 0,
  overseas_retained_count INTEGER NOT NULL DEFAULT 0,
  available_slots INTEGER NOT NULL,
  source_name VARCHAR(120) NOT NULL,
  source_url TEXT NOT NULL,
  last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (season_year, franchise_code)
);

-- 7. Data Import Logs
CREATE TABLE IF NOT EXISTS data_import_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider VARCHAR(80) NOT NULL,
  season_year INTEGER,
  status VARCHAR(30) NOT NULL CHECK (status IN ('SUCCESS', 'PARTIAL', 'CREDENTIALS_REQUIRED', 'ERROR')),
  records_imported INTEGER NOT NULL DEFAULT 0,
  message TEXT NOT NULL,
  source_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Multiplayer Auction Rooms
CREATE TABLE IF NOT EXISTS auction_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_code VARCHAR(12) UNIQUE NOT NULL,
  title VARCHAR(140) NOT NULL,
  host_participant_id UUID,
  auction_type VARCHAR(20) NOT NULL CHECK (auction_type IN ('MEGA', 'MINI', 'CUSTOM')),
  season_year INTEGER NOT NULL,
  rules_mode VARCHAR(20) NOT NULL DEFAULT 'OFFICIAL' CHECK (rules_mode IN ('OFFICIAL', 'CUSTOM')),
  config_json JSONB NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'LOBBY' CHECK (status IN ('LOBBY', 'RETENTION', 'LIVE', 'PAUSED', 'COMPLETED')),
  current_lot_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rooms_code ON auction_rooms (room_code);

-- 9. Room Participants (No account/email/password required; reconnect via session_token)
CREATE TABLE IF NOT EXISTS room_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES auction_rooms(id) ON DELETE CASCADE,
  display_name VARCHAR(60) NOT NULL,
  session_token VARCHAR(128) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'FRANCHISE_OWNER' CHECK (role IN ('HOST', 'FRANCHISE_OWNER', 'SPECTATOR')),
  assigned_franchise_code VARCHAR(10) REFERENCES franchises(code),
  is_connected BOOLEAN NOT NULL DEFAULT TRUE,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (room_id, session_token)
);

CREATE INDEX IF NOT EXISTS idx_participants_room ON room_participants (room_id);

-- 10. Per-Room Franchise Live State (All 10 Franchises per Room)
CREATE TABLE IF NOT EXISTS room_franchises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES auction_rooms(id) ON DELETE CASCADE,
  franchise_code VARCHAR(10) NOT NULL REFERENCES franchises(code),
  total_purse_cr NUMERIC(10, 2) NOT NULL,
  remaining_purse_cr NUMERIC(10, 2) NOT NULL,
  retention_spent_cr NUMERIC(10, 2) NOT NULL DEFAULT 0,
  auction_spent_cr NUMERIC(10, 2) NOT NULL DEFAULT 0,
  retained_count INTEGER NOT NULL DEFAULT 0,
  capped_retained_count INTEGER NOT NULL DEFAULT 0,
  uncapped_retained_count INTEGER NOT NULL DEFAULT 0,
  overseas_retained_count INTEGER NOT NULL DEFAULT 0,
  rtm_cards_total INTEGER NOT NULL DEFAULT 0,
  rtm_cards_remaining INTEGER NOT NULL DEFAULT 0,
  squad_count INTEGER NOT NULL DEFAULT 0,
  overseas_count INTEGER NOT NULL DEFAULT 0,
  retention_locked BOOLEAN NOT NULL DEFAULT FALSE,
  auto_bid_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (room_id, franchise_code)
);

CREATE INDEX IF NOT EXISTS idx_room_franchises_room ON room_franchises (room_id);

-- 11. Room Retentions (Direct pre-auction retentions & mini-auction carried-over retentions)
CREATE TABLE IF NOT EXISTS room_retentions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES auction_rooms(id) ON DELETE CASCADE,
  franchise_code VARCHAR(10) NOT NULL REFERENCES franchises(code),
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  slot_number INTEGER NOT NULL,
  is_capped BOOLEAN NOT NULL,
  is_overseas BOOLEAN NOT NULL,
  deduction_cr NUMERIC(10, 2) NOT NULL,
  actual_salary_cr NUMERIC(10, 2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (room_id, player_id)
);

CREATE INDEX IF NOT EXISTS idx_room_retentions_room ON room_retentions (room_id);

-- 12. Room Auction Lots (Ordered Auction Queue)
CREATE TABLE IF NOT EXISTS room_auction_lots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES auction_rooms(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  lot_order INTEGER NOT NULL,
  auction_set VARCHAR(60) NOT NULL,
  base_price_cr NUMERIC(10, 2) NOT NULL,
  previous_franchise_code VARCHAR(10) REFERENCES franchises(code),
  status VARCHAR(30) NOT NULL DEFAULT 'QUEUED' CHECK (status IN (
    'QUEUED', 'ACTIVE', 'RTM_DECISION', 'RTM_COUNTER_BID', 'RTM_FINAL_MATCH', 'SOLD', 'UNSOLD'
  )),
  current_bid_cr NUMERIC(10, 2) NOT NULL DEFAULT 0,
  highest_bidder_franchise_code VARCHAR(10) REFERENCES franchises(code),
  rtm_eligible_franchise_code VARCHAR(10) REFERENCES franchises(code),
  rtm_invoked BOOLEAN NOT NULL DEFAULT FALSE,
  rtm_counter_bid_cr NUMERIC(10, 2),
  winning_franchise_code VARCHAR(10) REFERENCES franchises(code),
  final_price_cr NUMERIC(10, 2) NOT NULL DEFAULT 0,
  acquisition_method VARCHAR(20) CHECK (acquisition_method IN ('AUCTION', 'RTM', 'UNSOLD')),
  timer_expires_at TIMESTAMPTZ,
  sold_at TIMESTAMPTZ,
  UNIQUE (room_id, player_id)
);

CREATE INDEX IF NOT EXISTS idx_lots_room_order ON room_auction_lots (room_id, lot_order);
CREATE INDEX IF NOT EXISTS idx_lots_room_status ON room_auction_lots (room_id, status);

-- 13. Immutable Server-Authoritative Bid Log
CREATE TABLE IF NOT EXISTS room_bids (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES auction_rooms(id) ON DELETE CASCADE,
  lot_id UUID NOT NULL REFERENCES room_auction_lots(id) ON DELETE CASCADE,
  franchise_code VARCHAR(10) NOT NULL REFERENCES franchises(code),
  participant_id UUID REFERENCES room_participants(id) ON DELETE SET NULL,
  bid_amount_cr NUMERIC(10, 2) NOT NULL,
  bid_type VARCHAR(20) NOT NULL CHECK (bid_type IN ('OPENING', 'INCREMENT', 'RTM_INVOKE', 'RTM_HIKE', 'RTM_MATCH', 'RTM_DECLINE')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bids_lot ON room_bids (lot_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bids_room ON room_bids (room_id, created_at DESC);

-- 14. Schema Migrations Tracking
CREATE TABLE IF NOT EXISTS schema_migrations (
  filename VARCHAR(255) PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
