export type AuctionType = 'MEGA' | 'MINI' | 'CUSTOM';
export type RulesMode = 'OFFICIAL' | 'CUSTOM';
export type RoomStatus =
  | 'LOBBY'
  | 'RETENTION'
  | 'TRADING'
  | 'READY_TO_START'
  | 'POOL_VOTING'
  | 'POOL_PREVIEW'
  | 'LIVE'
  | 'PAUSED'
  | 'JUDICIARY'
  | 'NOMINATIONS'
  | 'NOMINATION_READY'
  | 'COMPLETED';

export interface FormatCareerStats {
  matches?: string;
  runs?: string;
  batAvg?: string;
  hundredsFifties?: string;
  topScore?: string;
  wickets?: string;
  bowlAvg?: string;
  bestBowling?: string;
  catchesStumpings?: string;
}

export interface PlayerCareerStats {
  photoUrl?: string | null;
  bio?: string | null;
  wikipediaUrl?: string | null;
  t20?: FormatCareerStats;
  t20i?: FormatCareerStats;
  statsSource?: string;
}
export type LotStatus =
  | 'QUEUED'
  | 'ACTIVE'
  | 'RTM_DECISION'
  | 'RTM_COUNTER_BID'
  | 'RTM_FINAL_MATCH'
  | 'SOLD'
  | 'UNSOLD';

export interface Franchise {
  code: string;
  name: string;
  short_name: string;
  city: string;
  home_stadium: string;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  titles_won: number;
  title_years: string[];
  founded_year: number;
}

export interface BidIncrementSlab {
  upToCr: number | null;
  incrementCr: number;
}

export interface RoomConfig {
  auctionType: AuctionType;
  seasonYear: number;
  rulesMode: RulesMode;
  basePurseCr: number;
  minSquadSize: number;
  maxSquadSize: number;
  maxOverseas: number;
  maxRetentions: number;
  maxCappedRetentions: number | null;
  maxUncappedRetentions: number | null;
  maxOverseasRetentions: number | null;
  retentionSlabs: {
    mode: 'FIXED_2025_SLABS' | 'TIERED_2022_SLABS' | 'ACTUAL_CONTRACT';
    cappedSlabsCr: number[];
    uncappedSlabCr: number;
    tiered2022?: Record<number, number[]>;
  };
  rtmEnabled: boolean;
  rtmMode: 'NONE' | 'CLASSIC_MATCH' | 'IPL_2025_HIKE';
  rtmMaxCombinedWithRetentions: number;
  bidIncrements: BidIncrementSlab[];
  basePriceTiersCr: number[];
  timerSeconds: number;
  tradeDurationSeconds?: number;
  enableTrading?: boolean;
  auctionOrder: 'OFFICIAL_SETS' | 'HIGHEST_BASE_FIRST' | 'ROLE_GROUPED' | 'RANDOMIZED';
  playerPoolFilter: {
    includeUncapped: boolean;
    includeOverseas: boolean;
    sets?: string[];
  };
  matchFeeLakhs: number;
}

export interface Ruleset {
  id: string;
  season_year: number;
  auction_type: AuctionType;
  name: string;
  description: string;
  base_purse_cr: number;
  min_squad_size: number;
  max_squad_size: number;
  max_overseas: number;
  max_retentions: number;
  max_capped_retentions: number | null;
  max_uncapped_retentions: number | null;
  max_overseas_retentions: number | null;
  retention_slabs_json: RoomConfig['retentionSlabs'];
  rtm_enabled: boolean;
  rtm_mode: 'NONE' | 'CLASSIC_MATCH' | 'IPL_2025_HIKE';
  rtm_max_combined_with_retentions: number;
  bid_increments_json: BidIncrementSlab[];
  base_price_tiers_cr: number[];
  default_timer_seconds: number;
  match_fee_lakhs: number;
  source_name: string;
  source_url: string;
  last_updated: string;
}

export interface HistoricalRecord {
  id: string;
  player_id: string;
  season_year: number;
  franchise_code: string | null;
  previous_franchise_code: string | null;
  acquisition_type: 'RETAINED' | 'AUCTION_BUY' | 'RTM' | 'TRADED' | 'UNSOLD';
  base_price_cr: number | null;
  final_price_cr: number;
  is_capped_at_auction: boolean;
  auction_set: string | null;
  source_name: string;
  source_url: string;
  last_updated: string;
}

export interface CatalogPlayer {
  id: string;
  slug: string;
  name: string;
  nationality: string;
  is_overseas: boolean;
  playing_role: 'BATTER' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKETKEEPER';
  batting_style: string | null;
  bowling_style: string | null;
  photo_url: string | null;
  stats_json?: PlayerCareerStats;
  season_year: number;
  previous_franchise_code: string | null;
  current_franchise_code: string | null;
  pre_auction_status: 'AVAILABLE' | 'RETAINED' | 'RELEASED' | 'TRADED';
  retention_price_cr: number | null;
  base_price_cr: number;
  auction_set: string;
  set_order: number;
  is_capped: boolean;
  source_name: string;
  source_url: string;
  last_updated: string;
  history: HistoricalRecord[];
}

export interface RoomParticipant {
  id: string;
  display_name: string;
  role: 'HOST' | 'FRANCHISE_OWNER' | 'SPECTATOR';
  assigned_franchise_code: string | null;
  is_connected: boolean;
  is_banned?: boolean;
  last_seen_at: string;
}

export interface RoomFranchise {
  id: string;
  room_id: string;
  franchise_code: string;
  name: string;
  short_name: string;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  city: string;
  titles_won: number;
  total_purse_cr: number;
  remaining_purse_cr: number;
  retention_spent_cr: number;
  auction_spent_cr: number;
  retained_count: number;
  capped_retained_count: number;
  uncapped_retained_count: number;
  overseas_retained_count: number;
  rtm_cards_total: number;
  rtm_cards_remaining: number;
  squad_count: number;
  overseas_count: number;
  retention_locked: boolean;
  nomination_submitted?: boolean;
  auto_bid_enabled: boolean;
  max_allowed_bid_cr: number;
  reserved_budget_cr: number;
  remaining_mandatory_slots: number;
  open_slots: number;
  open_overseas_slots: number;
}

export interface RoomRetention {
  id: string;
  room_id: string;
  franchise_code: string;
  player_id: string;
  slot_number: number;
  is_capped: boolean;
  is_overseas: boolean;
  deduction_cr: number;
  actual_salary_cr: number;
  name: string;
  nationality: string;
  playing_role: 'BATTER' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKETKEEPER';
  photo_url: string | null;
  batting_style: string | null;
  bowling_style: string | null;
}

export interface RoomBid {
  id: string;
  lot_id: string;
  franchise_code: string;
  participant_id: string | null;
  display_name?: string | null;
  bid_amount_cr: number;
  bid_type: 'OPENING' | 'INCREMENT' | 'RTM_INVOKE' | 'RTM_HIKE' | 'RTM_MATCH' | 'RTM_DECLINE';
  created_at: string;
}

export interface ActiveLot {
  id: string;
  room_id: string;
  player_id: string;
  lot_order: number;
  auction_set: string;
  base_price_cr: number;
  previous_franchise_code: string | null;
  status: LotStatus;
  current_bid_cr: number;
  next_bid_cr: number;
  highest_bidder_franchise_code: string | null;
  rtm_eligible_franchise_code: string | null;
  rtm_invoked: boolean;
  rtm_counter_bid_cr: number | null;
  timer_expires_at: string | null;
  name: string;
  slug: string;
  nationality: string;
  is_overseas: boolean;
  playing_role: 'BATTER' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKETKEEPER';
  batting_style: string | null;
  bowling_style: string | null;
  is_capped: boolean;
  photo_url: string | null;
  stats_json?: PlayerCareerStats;
  source_name: string;
  source_url: string;
  last_updated: string;
  bids: RoomBid[];
  history: HistoricalRecord[];
}

export interface SoldLot {
  id: string;
  player_id: string;
  lot_order: number;
  auction_set: string;
  base_price_cr: number;
  previous_franchise_code: string | null;
  winning_franchise_code: string;
  final_price_cr: number;
  acquisition_method: 'AUCTION' | 'RTM';
  sold_at: string;
  name: string;
  nationality: string;
  is_overseas: boolean;
  playing_role: 'BATTER' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKETKEEPER';
  is_capped: boolean;
}

export interface UnsoldLot {
  id: string;
  player_id: string;
  lot_order: number;
  auction_set: string;
  base_price_cr: number;
  previous_franchise_code: string | null;
  name: string;
  nationality: string;
  is_overseas: boolean;
  playing_role: 'BATTER' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKETKEEPER';
  is_capped: boolean;
}

export interface UpcomingLot {
  id: string;
  lot_order: number;
  auction_set: string;
  base_price_cr: number;
  previous_franchise_code: string | null;
  player_id: string;
  name: string;
  nationality: string;
  is_overseas: boolean;
  playing_role: 'BATTER' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKETKEEPER';
  is_capped: boolean;
}

export interface RoomTrade {
  id: string;
  room_id: string;
  proposer_franchise_code: string;
  target_franchise_code: string;
  trade_type: 'ALL_CASH' | 'PLAYER_SWAP';
  offered_player_id: string | null;
  requested_player_id: string;
  cash_adjustment_cr: number;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED';
  offered_player_name: string | null;
  offered_player_role: string | null;
  offered_player_overseas: boolean | null;
  requested_player_name: string;
  requested_player_role: string;
  requested_player_overseas: boolean;
  created_at: string;
  resolved_at: string | null;
}

export interface TradeEndVotes {
  votedParticipantIds: string[];
  votesCount: number;
  totalEligible: number;
  majorityNeeded: number;
}

export interface PoolSetVoteOption {
  auctionSet: string;
  remainingCount: number;
  votes: number;
  voterNames: string[];
}

export interface PoolVotesState {
  currentSet: string | null;
  availableSets: PoolSetVoteOption[];
  votesByParticipant: Array<{
    participant_id: string;
    auction_set: string;
    display_name: string;
  }>;
}

export interface RoomNominationItem {
  id: string;
  room_id: string;
  nomination_round: number;
  franchise_code: string;
  player_id: string;
  name: string;
  nationality: string;
  is_overseas: boolean;
  playing_role: 'BATTER' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKETKEEPER';
  is_capped: boolean;
  created_at: string;
}

export interface NominationCandidate {
  player_id: string;
  base_price_cr: number;
  auction_set: string;
  lot_status: 'QUEUED' | 'UNSOLD';
  name: string;
  nationality: string;
  is_overseas: boolean;
  playing_role: 'BATTER' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKETKEEPER';
  is_capped: boolean;
}

export interface RoomPlayingXi {
  room_id: string;
  franchise_code: string;
  player_ids: string[];
  captain_player_id: string | null;
  selection_mode: 'MANUAL' | 'AI';
  updated_at: string;
}

export interface FranchiseAnalysis {
  franchiseCode: string;
  squadCount: number;
  overseasCount: number;
  squadRating: number;
  playingXiRating: number;
  combinedScore: number;
  combinedTotal200: number;
  rank: number;
  xiMode: 'MANUAL' | 'AI' | 'AUTO_PREVIEW';
  xiSelectedCount: number;
  selectedXiIds: string[];
  captainPlayerId: string | null;
  breakdown: {
    avgSquadPlayerRating: number;
    avgXiPlayerRating: number;
    battersCount: number;
    wkCount: number;
    allRoundersCount: number;
    bowlersCount: number;
    completenessScore: number;
    balanceScore: number;
  };
  playerRatings: Record<string, number>;
}

export interface PoolPreviewPlayer {
  lot_id: string;
  player_id: string;
  base_price_cr: number;
  auction_set: string;
  previous_franchise_code: string | null;
  name: string;
  nationality: string;
  is_overseas: boolean;
  playing_role: 'BATTER' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKETKEEPER';
  is_capped: boolean;
  photo_url: string | null;
}

export interface JudiciaryVoteItem {
  participant_id: string;
  vote: 'SUPPORT' | 'OPPOSE';
  display_name: string;
}

export interface RoomJudiciaryCase {
  id: string;
  room_id: string;
  initiated_by_participant_id: string;
  target_participant_id: string;
  target_display_name: string;
  target_franchise_code: string | null;
  previous_status: string;
  status: 'HOST_REPORT' | 'VOTING' | 'BANNED' | 'DISMISSED';
  report_text: string;
  report_voice_data: string | null;
  report_expires_at: string;
  vote_expires_at: string | null;
  decision_reason: string | null;
  created_at: string;
  resolved_at: string | null;
  votes?: JudiciaryVoteItem[];
  supportCount?: number;
  opposeCount?: number;
  eligibleVotersCount?: number;
}

export interface UserAuctionHistoryItem {
  id: string;
  user_id: string;
  room_id: string | null;
  room_code: string;
  room_title: string;
  auction_round_number: number;
  season_year: number;
  auction_type: AuctionType;
  franchise_code: string | null;
  final_rank: number | null;
  squad_count: number;
  squad_rating: number;
  playing_xi_rating: number;
  combined_score: number;
  remaining_purse_cr: number;
  players_acquired_json: Array<{
    name: string;
    role: string;
    priceCr: number;
    method: string;
  }>;
  completed_at: string;
}

export interface RoomChatMessage {
  id: string;
  room_id: string;
  participant_id: string | null;
  display_name: string;
  franchise_code: string | null;
  message_type: 'TEXT' | 'VOICE' | 'EMOJI' | 'GIF' | 'STICKER';
  content: string;
  media_data: string | null;
  created_at: string;
}

export interface RoomSnapshot {
  room: {
    id: string;
    room_code: string;
    title: string;
    host_participant_id: string;
    auction_type: AuctionType;
    season_year: number;
    rules_mode: RulesMode;
    config: RoomConfig;
    status: RoomStatus;
    current_lot_id: string | null;
    current_auction_set: string | null;
    retention_expires_at: string | null;
    retention_duration_seconds: number;
    trade_expires_at: string | null;
    trade_duration_seconds: number;
    nomination_expires_at: string | null;
    nomination_duration_seconds: number;
    nomination_round: number;
    pool_vote_expires_at: string | null;
    pool_preview_expires_at: string | null;
    pool_preview_duration_seconds: number;
    auction_round_number: number;
    judiciary_previous_status: string | null;
    accelerated_round_done?: boolean;
    created_at: string;
  };
  readiness?: {
    connectedCount: number;
    membersWithTeam: number;
    allTeamsSelected: boolean;
    assignedFranchisesCount: number;
    lockedRetentionsCount: number;
    allRetentionsSubmitted: boolean;
    submittedNominationsCount?: number;
    allNominationsSubmitted?: boolean;
  };
  participants: RoomParticipant[];
  franchises: RoomFranchise[];
  retentions: RoomRetention[];
  soldLots: SoldLot[];
  unsoldLots: UnsoldLot[];
  upcomingLots: UpcomingLot[];
  trades: RoomTrade[];
  tradeEndVotes: TradeEndVotes;
  poolVotes: PoolVotesState;
  poolPreview?: {
    auctionSet: string | null;
    players: PoolPreviewPlayer[];
  };
  judiciary?: {
    activeCase: RoomJudiciaryCase | null;
    recentCases: RoomJudiciaryCase[];
  };
  nominations?: {
    round: number;
    items: RoomNominationItem[];
    candidates: NominationCandidate[];
  };
  playingXis?: RoomPlayingXi[];
  teamAnalysis?: FranchiseAnalysis[];
  chatMessages?: RoomChatMessage[];
  activeLot: ActiveLot | null;
  counts: Record<string, number>;
  serverTime: string;
}

export function formatMoneyCr(cr: number | string | null | undefined): string {
  const n = Number(cr || 0);
  if (n === 0) return '₹0';
  if (n < 1) {
    return `₹${Math.round(n * 100)}L`;
  }
  return `₹${n.toFixed(2)} Cr`;
}

export function roleLabel(role: string): string {
  switch (role) {
    case 'BATTER':
      return 'Batter';
    case 'BOWLER':
      return 'Bowler';
    case 'ALL_ROUNDER':
      return 'All-Rounder';
    case 'WICKETKEEPER':
      return 'Wicketkeeper';
    default:
      return role;
  }
}
