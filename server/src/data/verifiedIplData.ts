export type PlayingRole = 'BATTER' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKETKEEPER';
export type AuctionType = 'MEGA' | 'MINI' | 'CUSTOM';

export interface FranchiseSeed {
  code: string;
  name: string;
  shortName: string;
  city: string;
  homeStadium: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  titlesWon: number;
  titleYears: string[];
  foundedYear: number;
}

export interface RulesetSeed {
  seasonYear: number;
  auctionType: AuctionType;
  name: string;
  description: string;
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
  bidIncrements: Array<{ upToCr: number | null; incrementCr: number }>;
  basePriceTiersCr: number[];
  defaultTimerSeconds: number;
  matchFeeLakhs: number;
  sourceName: string;
  sourceUrl: string;
  lastUpdated: string;
}

export interface PlayerSeed {
  slug: string;
  name: string;
  nationality: string;
  isOverseas: boolean;
  playingRole: PlayingRole;
  battingStyle: string;
  bowlingStyle: string;
  isCapped: boolean;
  // Season-specific records kept clean
  seasons: {
    [year: number]: {
      previousFranchise?: string | null;
      currentFranchise?: string | null;
      preAuctionStatus: 'AVAILABLE' | 'RETAINED' | 'RELEASED' | 'TRADED';
      retentionPriceCr?: number | null;
      basePriceCr: number;
      auctionSet: string;
      setOrder: number;
      isCapped: boolean;
    };
  };
  history: Array<{
    seasonYear: number;
    franchiseCode: string | null;
    previousFranchiseCode?: string | null;
    acquisitionType: 'RETAINED' | 'AUCTION_BUY' | 'RTM' | 'TRADED' | 'UNSOLD';
    basePriceCr?: number | null;
    finalPriceCr: number;
    isCapped: boolean;
    auctionSet?: string;
    notes?: string;
  }>;
}

export const OFFICIAL_SOURCE_NAME = 'Official IPL / BCCI Auction Records (iplt20.com)';
export const OFFICIAL_SOURCE_URL = 'https://www.iplt20.com/auction';
export const SNAPSHOT_LAST_UPDATED = '2026-12-03T12:00:00Z';

export const FRANCHISES: FranchiseSeed[] = [
  {
    code: 'CSK',
    name: 'Chennai Super Kings',
    shortName: 'CSK',
    city: 'Chennai',
    homeStadium: 'M. A. Chidambaram Stadium',
    primaryColor: '#F9CD05',
    secondaryColor: '#004BA0',
    accentColor: '#FDB913',
    titlesWon: 5,
    titleYears: ['2010', '2011', '2018', '2021', '2023'],
    foundedYear: 2008,
  },
  {
    code: 'MI',
    name: 'Mumbai Indians',
    shortName: 'MI',
    city: 'Mumbai',
    homeStadium: 'Wankhede Stadium',
    primaryColor: '#004BA0',
    secondaryColor: '#D1AB3E',
    accentColor: '#0078D7',
    titlesWon: 5,
    titleYears: ['2013', '2015', '2017', '2019', '2020'],
    foundedYear: 2008,
  },
  {
    code: 'RCB',
    name: 'Royal Challengers Bengaluru',
    shortName: 'RCB',
    city: 'Bengaluru',
    homeStadium: 'M. Chinnaswamy Stadium',
    primaryColor: '#EC1C24',
    secondaryColor: '#2B2A29',
    accentColor: '#D4AF37',
    titlesWon: 1,
    titleYears: ['2025'],
    foundedYear: 2008,
  },
  {
    code: 'KKR',
    name: 'Kolkata Knight Riders',
    shortName: 'KKR',
    city: 'Kolkata',
    homeStadium: 'Eden Gardens',
    primaryColor: '#3A225D',
    secondaryColor: '#B3A123',
    accentColor: '#F3D266',
    titlesWon: 3,
    titleYears: ['2012', '2014', '2024'],
    foundedYear: 2008,
  },
  {
    code: 'SRH',
    name: 'Sunrisers Hyderabad',
    shortName: 'SRH',
    city: 'Hyderabad',
    homeStadium: 'Rajiv Gandhi International Stadium',
    primaryColor: '#FF822A',
    secondaryColor: '#1C1C1C',
    accentColor: '#F26522',
    titlesWon: 1,
    titleYears: ['2016'],
    foundedYear: 2013,
  },
  {
    code: 'RR',
    name: 'Rajasthan Royals',
    shortName: 'RR',
    city: 'Jaipur',
    homeStadium: 'Sawai Mansingh Stadium',
    primaryColor: '#EA1A85',
    secondaryColor: '#004BA0',
    accentColor: '#FF69B4',
    titlesWon: 1,
    titleYears: ['2008'],
    foundedYear: 2008,
  },
  {
    code: 'DC',
    name: 'Delhi Capitals',
    shortName: 'DC',
    city: 'Delhi',
    homeStadium: 'Arun Jaitley Stadium',
    primaryColor: '#0078BC',
    secondaryColor: '#EF1B23',
    accentColor: '#17479E',
    titlesWon: 0,
    titleYears: [],
    foundedYear: 2008,
  },
  {
    code: 'PBKS',
    name: 'Punjab Kings',
    shortName: 'PBKS',
    city: 'Mullanpur',
    homeStadium: 'Maharaja Yadavindra Singh Stadium',
    primaryColor: '#DD1F2D',
    secondaryColor: '#D7D8D9',
    accentColor: '#A7A9AC',
    titlesWon: 0,
    titleYears: [],
    foundedYear: 2008,
  },
  {
    code: 'GT',
    name: 'Gujarat Titans',
    shortName: 'GT',
    city: 'Ahmedabad',
    homeStadium: 'Narendra Modi Stadium',
    primaryColor: '#1B2133',
    secondaryColor: '#B8974A',
    accentColor: '#0B4973',
    titlesWon: 1,
    titleYears: ['2022'],
    foundedYear: 2022,
  },
  {
    code: 'LSG',
    name: 'Lucknow Super Giants',
    shortName: 'LSG',
    city: 'Lucknow',
    homeStadium: 'BRSABV Ekana Cricket Stadium',
    primaryColor: '#0057E2',
    secondaryColor: '#FF7E20',
    accentColor: '#A72056',
    titlesWon: 0,
    titleYears: [],
    foundedYear: 2022,
  },
];

export const STANDARD_2025_CYCLE_INCREMENTS = [
  { upToCr: 1.0, incrementCr: 0.05 },
  { upToCr: 2.0, incrementCr: 0.1 },
  { upToCr: 5.0, incrementCr: 0.2 },
  { upToCr: null, incrementCr: 0.25 },
];

export const STANDARD_2022_CYCLE_INCREMENTS = [
  { upToCr: 1.0, incrementCr: 0.05 },
  { upToCr: 2.0, incrementCr: 0.1 },
  { upToCr: 5.0, incrementCr: 0.2 },
  { upToCr: null, incrementCr: 0.25 },
];

export const SEASON_RULESETS: RulesetSeed[] = [
  {
    seasonYear: 2025,
    auctionType: 'MEGA',
    name: 'IPL 2025 Mega Auction (Official BCCI Rules)',
    description:
      '₹120 Cr purse, max 6 retentions/RTM combined (max 5 capped, max 2 uncapped), official ₹18/14/11/18/14 Cr + ₹4 Cr slabs, and 2025 RTM hike rule.',
    basePurseCr: 120.0,
    minSquadSize: 18,
    maxSquadSize: 25,
    maxOverseas: 8,
    maxRetentions: 6,
    maxCappedRetentions: 5,
    maxUncappedRetentions: 2,
    maxOverseasRetentions: null,
    retentionSlabs: {
      mode: 'FIXED_2025_SLABS',
      cappedSlabsCr: [18, 14, 11, 18, 14],
      uncappedSlabCr: 4,
    },
    rtmEnabled: true,
    rtmMode: 'IPL_2025_HIKE',
    rtmMaxCombinedWithRetentions: 6,
    bidIncrements: STANDARD_2025_CYCLE_INCREMENTS,
    basePriceTiersCr: [0.3, 0.4, 0.5, 0.75, 1.0, 1.25, 1.5, 2.0],
    defaultTimerSeconds: 15,
    matchFeeLakhs: 7.5,
    sourceName: OFFICIAL_SOURCE_NAME,
    sourceUrl: 'https://www.iplt20.com/news/4096/ipl-governing-council-announces-player-regulations-for-tata-ipl-2025-27',
    lastUpdated: '2024-11-24T00:00:00Z',
  },
  {
    seasonYear: 2026,
    auctionType: 'MINI',
    name: 'IPL 2026 Mini Auction (Abu Dhabi Official Rules)',
    description:
      '2025–27 cycle mini-auction held Dec 16, 2025. Unlimited retentions up to 25-player cap at contract price. No RTM cards.',
    basePurseCr: 120.0,
    minSquadSize: 18,
    maxSquadSize: 25,
    maxOverseas: 8,
    maxRetentions: 25,
    maxCappedRetentions: null,
    maxUncappedRetentions: null,
    maxOverseasRetentions: 8,
    retentionSlabs: {
      mode: 'ACTUAL_CONTRACT',
      cappedSlabsCr: [],
      uncappedSlabCr: 0,
    },
    rtmEnabled: false,
    rtmMode: 'NONE',
    rtmMaxCombinedWithRetentions: 0,
    bidIncrements: STANDARD_2025_CYCLE_INCREMENTS,
    basePriceTiersCr: [0.3, 0.4, 0.5, 0.75, 1.0, 1.25, 1.5, 2.0],
    defaultTimerSeconds: 15,
    matchFeeLakhs: 7.5,
    sourceName: OFFICIAL_SOURCE_NAME,
    sourceUrl: 'https://www.iplt20.com/auction/2026',
    lastUpdated: '2025-12-16T00:00:00Z',
  },
  {
    seasonYear: 2027,
    auctionType: 'MINI',
    name: 'IPL 2027 Mini Auction (Goa Official Rules)',
    description:
      'Final mini-auction of the 2025–27 cycle (Dec 16, 2026, Goa). ₹130 Cr team purse; retentions closed Nov 17, 2026; 282 shortlisted pool. No RTM cards.',
    basePurseCr: 130.0,
    minSquadSize: 18,
    maxSquadSize: 25,
    maxOverseas: 8,
    maxRetentions: 25,
    maxCappedRetentions: null,
    maxUncappedRetentions: null,
    maxOverseasRetentions: 8,
    retentionSlabs: {
      mode: 'ACTUAL_CONTRACT',
      cappedSlabsCr: [],
      uncappedSlabCr: 0,
    },
    rtmEnabled: false,
    rtmMode: 'NONE',
    rtmMaxCombinedWithRetentions: 0,
    bidIncrements: STANDARD_2025_CYCLE_INCREMENTS,
    basePriceTiersCr: [0.3, 0.4, 0.5, 0.75, 1.0, 1.25, 1.5, 2.0],
    defaultTimerSeconds: 15,
    matchFeeLakhs: 7.5,
    sourceName: OFFICIAL_SOURCE_NAME,
    sourceUrl: 'https://www.iplt20.com/auction',
    lastUpdated: '2026-12-03T12:00:00Z',
  },
  {
    seasonYear: 2024,
    auctionType: 'MINI',
    name: 'IPL 2024 Mini Auction (Dubai Official Rules)',
    description:
      '₹100 Cr purse (+ leftover 2023 purse), min 18 / max 25 players, max 8 overseas, unlimited retentions up to 25, no RTM.',
    basePurseCr: 100.0,
    minSquadSize: 18,
    maxSquadSize: 25,
    maxOverseas: 8,
    maxRetentions: 25,
    maxCappedRetentions: null,
    maxUncappedRetentions: null,
    maxOverseasRetentions: 8,
    retentionSlabs: {
      mode: 'ACTUAL_CONTRACT',
      cappedSlabsCr: [],
      uncappedSlabCr: 0,
    },
    rtmEnabled: false,
    rtmMode: 'NONE',
    rtmMaxCombinedWithRetentions: 0,
    bidIncrements: STANDARD_2022_CYCLE_INCREMENTS,
    basePriceTiersCr: [0.2, 0.3, 0.4, 0.5, 0.75, 1.0, 1.5, 2.0],
    defaultTimerSeconds: 15,
    matchFeeLakhs: 0,
    sourceName: OFFICIAL_SOURCE_NAME,
    sourceUrl: 'https://www.iplt20.com/auction/2024',
    lastUpdated: '2023-12-19T00:00:00Z',
  },
  {
    seasonYear: 2022,
    auctionType: 'MEGA',
    name: 'IPL 2022 Mega Auction (Official BCCI Rules)',
    description:
      '₹90 Cr purse, max 4 retentions (max 3 Indian / 2 overseas / 2 uncapped) using 2022 tiered deduction slabs, and NO RTM cards.',
    basePurseCr: 90.0,
    minSquadSize: 18,
    maxSquadSize: 25,
    maxOverseas: 8,
    maxRetentions: 4,
    maxCappedRetentions: 4,
    maxUncappedRetentions: 2,
    maxOverseasRetentions: 2,
    retentionSlabs: {
      mode: 'TIERED_2022_SLABS',
      cappedSlabsCr: [16, 12, 8, 6],
      uncappedSlabCr: 4,
      tiered2022: {
        1: [14],
        2: [14, 10],
        3: [15, 11, 7],
        4: [16, 12, 8, 6],
      },
    },
    rtmEnabled: false,
    rtmMode: 'NONE',
    rtmMaxCombinedWithRetentions: 0,
    bidIncrements: STANDARD_2022_CYCLE_INCREMENTS,
    basePriceTiersCr: [0.2, 0.3, 0.4, 0.5, 0.75, 1.0, 1.5, 2.0],
    defaultTimerSeconds: 15,
    matchFeeLakhs: 0,
    sourceName: OFFICIAL_SOURCE_NAME,
    sourceUrl: 'https://www.iplt20.com/auction/2022',
    lastUpdated: '2022-02-12T00:00:00Z',
  },
  {
    seasonYear: 2025,
    auctionType: 'CUSTOM',
    name: 'Custom IPL Auction (Configurable Rules)',
    description:
      'Customizable IPL auction template defaulting to 2025 cycle limits while allowing the host to configure purse, retentions, RTMs, squad limits, timer, and bid increments.',
    basePurseCr: 120.0,
    minSquadSize: 18,
    maxSquadSize: 25,
    maxOverseas: 8,
    maxRetentions: 6,
    maxCappedRetentions: 5,
    maxUncappedRetentions: 2,
    maxOverseasRetentions: null,
    retentionSlabs: {
      mode: 'FIXED_2025_SLABS',
      cappedSlabsCr: [18, 14, 11, 18, 14],
      uncappedSlabCr: 4,
    },
    rtmEnabled: true,
    rtmMode: 'IPL_2025_HIKE',
    rtmMaxCombinedWithRetentions: 6,
    bidIncrements: STANDARD_2025_CYCLE_INCREMENTS,
    basePriceTiersCr: [0.3, 0.4, 0.5, 0.75, 1.0, 1.25, 1.5, 2.0],
    defaultTimerSeconds: 15,
    matchFeeLakhs: 7.5,
    sourceName: OFFICIAL_SOURCE_NAME,
    sourceUrl: OFFICIAL_SOURCE_URL,
    lastUpdated: SNAPSHOT_LAST_UPDATED,
  },
];

// Official Mini Auction pre-auction franchise snapshots
export interface FranchiseSnapshotSeed {
  seasonYear: number;
  franchiseCode: string;
  totalPurseCr: number;
  retainedSpentCr: number;
  remainingPurseCr: number;
  retainedPlayersCount: number;
  overseasRetainedCount: number;
  availableSlots: number;
  sourceUrl: string;
  lastUpdated: string;
}

export const SEASON_FRANCHISE_SNAPSHOTS: FranchiseSnapshotSeed[] = [
  // IPL 2026 Mini Auction (Dec 16, 2025, Abu Dhabi)
  { seasonYear: 2026, franchiseCode: 'CSK', totalPurseCr: 120.0, retainedSpentCr: 76.6, remainingPurseCr: 43.4, retainedPlayersCount: 16, overseasRetainedCount: 4, availableSlots: 9, sourceUrl: 'https://www.iplt20.com/auction/2026', lastUpdated: '2025-11-15T18:00:00Z' },
  { seasonYear: 2026, franchiseCode: 'DC', totalPurseCr: 120.0, retainedSpentCr: 98.2, remainingPurseCr: 21.8, retainedPlayersCount: 17, overseasRetainedCount: 3, availableSlots: 8, sourceUrl: 'https://www.iplt20.com/auction/2026', lastUpdated: '2025-11-15T18:00:00Z' },
  { seasonYear: 2026, franchiseCode: 'GT', totalPurseCr: 120.0, retainedSpentCr: 107.1, remainingPurseCr: 12.9, retainedPlayersCount: 20, overseasRetainedCount: 4, availableSlots: 5, sourceUrl: 'https://www.iplt20.com/auction/2026', lastUpdated: '2025-11-15T18:00:00Z' },
  { seasonYear: 2026, franchiseCode: 'KKR', totalPurseCr: 120.0, retainedSpentCr: 55.7, remainingPurseCr: 64.3, retainedPlayersCount: 12, overseasRetainedCount: 2, availableSlots: 13, sourceUrl: 'https://www.iplt20.com/auction/2026', lastUpdated: '2025-11-15T18:00:00Z' },
  { seasonYear: 2026, franchiseCode: 'LSG', totalPurseCr: 120.0, retainedSpentCr: 97.05, remainingPurseCr: 22.95, retainedPlayersCount: 19, overseasRetainedCount: 4, availableSlots: 6, sourceUrl: 'https://www.iplt20.com/auction/2026', lastUpdated: '2025-11-15T18:00:00Z' },
  { seasonYear: 2026, franchiseCode: 'MI', totalPurseCr: 120.0, retainedSpentCr: 117.25, remainingPurseCr: 2.75, retainedPlayersCount: 20, overseasRetainedCount: 7, availableSlots: 5, sourceUrl: 'https://www.iplt20.com/auction/2026', lastUpdated: '2025-11-15T18:00:00Z' },
  { seasonYear: 2026, franchiseCode: 'PBKS', totalPurseCr: 120.0, retainedSpentCr: 108.5, remainingPurseCr: 11.5, retainedPlayersCount: 21, overseasRetainedCount: 6, availableSlots: 4, sourceUrl: 'https://www.iplt20.com/auction/2026', lastUpdated: '2025-11-15T18:00:00Z' },
  { seasonYear: 2026, franchiseCode: 'RCB', totalPurseCr: 120.0, retainedSpentCr: 103.6, remainingPurseCr: 16.4, retainedPlayersCount: 17, overseasRetainedCount: 6, availableSlots: 8, sourceUrl: 'https://www.iplt20.com/auction/2026', lastUpdated: '2025-11-15T18:00:00Z' },
  { seasonYear: 2026, franchiseCode: 'RR', totalPurseCr: 120.0, retainedSpentCr: 103.95, remainingPurseCr: 16.05, retainedPlayersCount: 16, overseasRetainedCount: 7, availableSlots: 9, sourceUrl: 'https://www.iplt20.com/auction/2026', lastUpdated: '2025-11-15T18:00:00Z' },
  { seasonYear: 2026, franchiseCode: 'SRH', totalPurseCr: 120.0, retainedSpentCr: 94.5, remainingPurseCr: 25.5, retainedPlayersCount: 15, overseasRetainedCount: 6, availableSlots: 10, sourceUrl: 'https://www.iplt20.com/auction/2026', lastUpdated: '2025-11-15T18:00:00Z' },

  // IPL 2027 Mini Auction (Dec 16, 2026, Goa - Official Pre-Auction Retained/Purse State)
  { seasonYear: 2027, franchiseCode: 'CSK', totalPurseCr: 130.0, retainedSpentCr: 101.95, remainingPurseCr: 28.05, retainedPlayersCount: 19, overseasRetainedCount: 4, availableSlots: 6, sourceUrl: 'https://www.iplt20.com/auction', lastUpdated: '2026-11-17T18:00:00Z' },
  { seasonYear: 2027, franchiseCode: 'DC', totalPurseCr: 130.0, retainedSpentCr: 90.5, remainingPurseCr: 39.5, retainedPlayersCount: 17, overseasRetainedCount: 4, availableSlots: 8, sourceUrl: 'https://www.iplt20.com/auction', lastUpdated: '2026-11-17T18:00:00Z' },
  { seasonYear: 2027, franchiseCode: 'GT', totalPurseCr: 130.0, retainedSpentCr: 121.25, remainingPurseCr: 8.75, retainedPlayersCount: 22, overseasRetainedCount: 6, availableSlots: 3, sourceUrl: 'https://www.iplt20.com/auction', lastUpdated: '2026-11-17T18:00:00Z' },
  { seasonYear: 2027, franchiseCode: 'KKR', totalPurseCr: 130.0, retainedSpentCr: 88.35, remainingPurseCr: 41.65, retainedPlayersCount: 17, overseasRetainedCount: 5, availableSlots: 8, sourceUrl: 'https://www.iplt20.com/auction', lastUpdated: '2026-11-17T18:00:00Z' },
  { seasonYear: 2027, franchiseCode: 'LSG', totalPurseCr: 130.0, retainedSpentCr: 82.55, remainingPurseCr: 47.45, retainedPlayersCount: 18, overseasRetainedCount: 5, availableSlots: 7, sourceUrl: 'https://www.iplt20.com/auction', lastUpdated: '2026-11-17T18:00:00Z' },
  { seasonYear: 2027, franchiseCode: 'MI', totalPurseCr: 130.0, retainedSpentCr: 97.4, remainingPurseCr: 32.6, retainedPlayersCount: 17, overseasRetainedCount: 6, availableSlots: 8, sourceUrl: 'https://www.iplt20.com/auction', lastUpdated: '2026-11-17T18:00:00Z' },
  { seasonYear: 2027, franchiseCode: 'PBKS', totalPurseCr: 130.0, retainedSpentCr: 111.4, remainingPurseCr: 18.6, retainedPlayersCount: 19, overseasRetainedCount: 6, availableSlots: 6, sourceUrl: 'https://www.iplt20.com/auction', lastUpdated: '2026-11-17T18:00:00Z' },
  { seasonYear: 2027, franchiseCode: 'RCB', totalPurseCr: 130.0, retainedSpentCr: 115.85, remainingPurseCr: 14.15, retainedPlayersCount: 20, overseasRetainedCount: 7, availableSlots: 5, sourceUrl: 'https://www.iplt20.com/auction', lastUpdated: '2026-11-17T18:00:00Z' },
  { seasonYear: 2027, franchiseCode: 'RR', totalPurseCr: 130.0, retainedSpentCr: 102.95, remainingPurseCr: 27.05, retainedPlayersCount: 19, overseasRetainedCount: 5, availableSlots: 6, sourceUrl: 'https://www.iplt20.com/auction', lastUpdated: '2026-11-17T18:00:00Z' },
  { seasonYear: 2027, franchiseCode: 'SRH', totalPurseCr: 130.0, retainedSpentCr: 89.85, remainingPurseCr: 40.15, retainedPlayersCount: 18, overseasRetainedCount: 5, availableSlots: 7, sourceUrl: 'https://www.iplt20.com/auction', lastUpdated: '2026-11-17T18:00:00Z' },
];

// Compact helper to define verified players cleanly without duplicating boilerplate
type SimplePlayerInput = {
  slug: string;
  name: string;
  nat: string;
  role: PlayingRole;
  bat: string;
  bowl: string;
  capped: boolean;
  // 2025 Mega Auction
  p25Prev?: string | null;
  p25Status: 'AVAILABLE' | 'RETAINED';
  p25RetPrice?: number | null;
  p25Base: number;
  p25Set: string;
  p25Order: number;
  p25BuyTeam?: string | null;
  p25BuyPrice?: number;
  p25Acq?: 'RETAINED' | 'AUCTION_BUY' | 'RTM' | 'UNSOLD';
  // 2026 Mini Auction (optional override)
  p26Status?: 'AVAILABLE' | 'RETAINED' | 'RELEASED';
  p26Team?: string | null;
  p26RetPrice?: number | null;
  p26BuyTeam?: string | null;
  p26BuyPrice?: number;
  p26Base?: number;
  // 2027 Mini Auction (optional override)
  p27Status?: 'AVAILABLE' | 'RETAINED' | 'RELEASED' | 'TRADED';
  p27Team?: string | null;
  p27RetPrice?: number | null;
  p27Base?: number;
};

const RAW_PLAYERS: SimplePlayerInput[] = [
  // ============ 2025 OFFICIAL RETENTIONS (46 PLAYERS) ============
  // CSK
  { slug: 'ruturaj-gaikwad', name: 'Ruturaj Gaikwad', nat: 'India', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'CSK', p25Status: 'RETAINED', p25RetPrice: 18.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 1, p25BuyTeam: 'CSK', p25BuyPrice: 18.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'CSK', p26RetPrice: 18.0, p27Status: 'RETAINED', p27Team: 'CSK', p27RetPrice: 18.0 },
  { slug: 'ravindra-jadeja', name: 'Ravindra Jadeja', nat: 'India', role: 'ALL_ROUNDER', bat: 'Left-hand bat', bowl: 'Slow left-arm orthodox', capped: true, p25Prev: 'CSK', p25Status: 'RETAINED', p25RetPrice: 18.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 2, p25BuyTeam: 'CSK', p25BuyPrice: 18.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'CSK', p26RetPrice: 18.0, p27Status: 'TRADED', p27Team: 'RR', p27RetPrice: 18.0 },
  { slug: 'matheesha-pathirana', name: 'Matheesha Pathirana', nat: 'Sri Lanka', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: 'CSK', p25Status: 'RETAINED', p25RetPrice: 13.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 3, p25BuyTeam: 'CSK', p25BuyPrice: 13.0, p25Acq: 'RETAINED', p26Status: 'RELEASED', p26Team: 'CSK', p26Base: 2.0, p26BuyTeam: 'KKR', p26BuyPrice: 18.0, p27Status: 'RELEASED', p27Team: 'KKR', p27Base: 2.0 },
  { slug: 'shivam-dube', name: 'Shivam Dube', nat: 'India', role: 'ALL_ROUNDER', bat: 'Left-hand bat', bowl: 'Right-arm medium', capped: true, p25Prev: 'CSK', p25Status: 'RETAINED', p25RetPrice: 12.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 4, p25BuyTeam: 'CSK', p25BuyPrice: 12.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'CSK', p26RetPrice: 12.0, p27Status: 'RETAINED', p27Team: 'CSK', p27RetPrice: 12.0 },
  { slug: 'ms-dhoni', name: 'MS Dhoni', nat: 'India', role: 'WICKETKEEPER', bat: 'Right-hand bat', bowl: 'Right-arm medium', capped: false, p25Prev: 'CSK', p25Status: 'RETAINED', p25RetPrice: 4.0, p25Base: 0.3, p25Set: 'RETENTION_POOL', p25Order: 5, p25BuyTeam: 'CSK', p25BuyPrice: 4.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'CSK', p26RetPrice: 4.0 },

  // DC
  { slug: 'axar-patel', name: 'Axar Patel', nat: 'India', role: 'ALL_ROUNDER', bat: 'Left-hand bat', bowl: 'Slow left-arm orthodox', capped: true, p25Prev: 'DC', p25Status: 'RETAINED', p25RetPrice: 16.5, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 6, p25BuyTeam: 'DC', p25BuyPrice: 16.5, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'DC', p26RetPrice: 16.5, p27Status: 'RETAINED', p27Team: 'DC', p27RetPrice: 16.5 },
  { slug: 'kuldeep-yadav', name: 'Kuldeep Yadav', nat: 'India', role: 'BOWLER', bat: 'Left-hand bat', bowl: 'Left-arm wrist spin', capped: true, p25Prev: 'DC', p25Status: 'RETAINED', p25RetPrice: 13.25, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 7, p25BuyTeam: 'DC', p25BuyPrice: 13.25, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'DC', p26RetPrice: 13.25, p27Status: 'TRADED', p27Team: 'LSG', p27RetPrice: 13.25 },
  { slug: 'tristan-stubbs', name: 'Tristan Stubbs', nat: 'South Africa', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'DC', p25Status: 'RETAINED', p25RetPrice: 10.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 8, p25BuyTeam: 'DC', p25BuyPrice: 10.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'DC', p26RetPrice: 10.0, p27Status: 'RETAINED', p27Team: 'DC', p27RetPrice: 10.0 },
  { slug: 'abhishek-porel', name: 'Abishek Porel', nat: 'India', role: 'WICKETKEEPER', bat: 'Left-hand bat', bowl: 'None', capped: false, p25Prev: 'DC', p25Status: 'RETAINED', p25RetPrice: 4.0, p25Base: 0.3, p25Set: 'RETENTION_POOL', p25Order: 9, p25BuyTeam: 'DC', p25BuyPrice: 4.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'DC', p26RetPrice: 4.0, p27Status: 'RELEASED', p27Team: 'DC', p27Base: 0.75 },

  // GT
  { slug: 'rashid-khan', name: 'Rashid Khan', nat: 'Afghanistan', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm legbreak', capped: true, p25Prev: 'GT', p25Status: 'RETAINED', p25RetPrice: 18.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 10, p25BuyTeam: 'GT', p25BuyPrice: 18.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'GT', p26RetPrice: 18.0, p27Status: 'RETAINED', p27Team: 'GT', p27RetPrice: 18.0 },
  { slug: 'shubman-gill', name: 'Shubman Gill', nat: 'India', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'GT', p25Status: 'RETAINED', p25RetPrice: 16.5, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 11, p25BuyTeam: 'GT', p25BuyPrice: 16.5, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'GT', p26RetPrice: 16.5, p27Status: 'RETAINED', p27Team: 'GT', p27RetPrice: 16.5 },
  { slug: 'sai-sudharsan', name: 'Sai Sudharsan', nat: 'India', role: 'BATTER', bat: 'Left-hand bat', bowl: 'Right-arm legbreak', capped: true, p25Prev: 'GT', p25Status: 'RETAINED', p25RetPrice: 8.5, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 12, p25BuyTeam: 'GT', p25BuyPrice: 8.5, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'GT', p26RetPrice: 8.5, p27Status: 'RETAINED', p27Team: 'GT', p27RetPrice: 8.5 },
  { slug: 'rahul-tewatia', name: 'Rahul Tewatia', nat: 'India', role: 'ALL_ROUNDER', bat: 'Left-hand bat', bowl: 'Right-arm legbreak', capped: false, p25Prev: 'GT', p25Status: 'RETAINED', p25RetPrice: 4.0, p25Base: 0.3, p25Set: 'RETENTION_POOL', p25Order: 13, p25BuyTeam: 'GT', p25BuyPrice: 4.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'GT', p26RetPrice: 4.0, p27Status: 'RETAINED', p27Team: 'GT', p27RetPrice: 4.0 },
  { slug: 'shahrukh-khan', name: 'Shahrukh Khan', nat: 'India', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: false, p25Prev: 'GT', p25Status: 'RETAINED', p25RetPrice: 4.0, p25Base: 0.3, p25Set: 'RETENTION_POOL', p25Order: 14, p25BuyTeam: 'GT', p25BuyPrice: 4.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'GT', p26RetPrice: 4.0, p27Status: 'RELEASED', p27Team: 'GT', p27Base: 0.75 },

  // KKR
  { slug: 'rinku-singh', name: 'Rinku Singh', nat: 'India', role: 'BATTER', bat: 'Left-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'KKR', p25Status: 'RETAINED', p25RetPrice: 13.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 15, p25BuyTeam: 'KKR', p25BuyPrice: 13.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'KKR', p26RetPrice: 13.0, p27Status: 'RETAINED', p27Team: 'KKR', p27RetPrice: 13.0 },
  { slug: 'varun-chakaravarthy', name: 'Varun Chakaravarthy', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm legbreak', capped: true, p25Prev: 'KKR', p25Status: 'RETAINED', p25RetPrice: 12.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 16, p25BuyTeam: 'KKR', p25BuyPrice: 12.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'KKR', p26RetPrice: 12.0, p27Status: 'RETAINED', p27Team: 'KKR', p27RetPrice: 12.0 },
  { slug: 'sunil-narine', name: 'Sunil Narine', nat: 'West Indies', role: 'ALL_ROUNDER', bat: 'Left-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'KKR', p25Status: 'RETAINED', p25RetPrice: 12.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 17, p25BuyTeam: 'KKR', p25BuyPrice: 12.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'KKR', p26RetPrice: 12.0, p27Status: 'RETAINED', p27Team: 'KKR', p27RetPrice: 12.0 },
  { slug: 'andre-russell', name: 'Andre Russell', nat: 'West Indies', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: 'KKR', p25Status: 'RETAINED', p25RetPrice: 12.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 18, p25BuyTeam: 'KKR', p25BuyPrice: 12.0, p25Acq: 'RETAINED', p26Status: 'RELEASED', p26Team: 'KKR', p26Base: 2.0, p27Status: 'AVAILABLE', p27Base: 2.0 },
  { slug: 'harshit-rana', name: 'Harshit Rana', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: false, p25Prev: 'KKR', p25Status: 'RETAINED', p25RetPrice: 4.0, p25Base: 0.3, p25Set: 'RETENTION_POOL', p25Order: 19, p25BuyTeam: 'KKR', p25BuyPrice: 4.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'KKR', p26RetPrice: 4.0, p27Status: 'RETAINED', p27Team: 'KKR', p27RetPrice: 4.0 },
  { slug: 'ramandeep-singh', name: 'Ramandeep Singh', nat: 'India', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm medium', capped: false, p25Prev: 'KKR', p25Status: 'RETAINED', p25RetPrice: 4.0, p25Base: 0.3, p25Set: 'RETENTION_POOL', p25Order: 20, p25BuyTeam: 'KKR', p25BuyPrice: 4.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'KKR', p26RetPrice: 4.0, p27Status: 'RETAINED', p27Team: 'KKR', p27RetPrice: 4.0 },

  // LSG
  { slug: 'nicholas-pooran', name: 'Nicholas Pooran', nat: 'West Indies', role: 'WICKETKEEPER', bat: 'Left-hand bat', bowl: 'None', capped: true, p25Prev: 'LSG', p25Status: 'RETAINED', p25RetPrice: 21.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 21, p25BuyTeam: 'LSG', p25BuyPrice: 21.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'LSG', p26RetPrice: 21.0, p27Status: 'RETAINED', p27Team: 'LSG', p27RetPrice: 21.0 },
  { slug: 'ravi-bishnoi', name: 'Ravi Bishnoi', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm legbreak', capped: true, p25Prev: 'LSG', p25Status: 'RETAINED', p25RetPrice: 11.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 22, p25BuyTeam: 'LSG', p25BuyPrice: 11.0, p25Acq: 'RETAINED', p26Status: 'RELEASED', p26Team: 'LSG', p26Base: 2.0, p26BuyTeam: 'RR', p26BuyPrice: 7.2, p27Status: 'RETAINED', p27Team: 'RR', p27RetPrice: 7.2 },
  { slug: 'mayank-yadav', name: 'Mayank Yadav', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: 'LSG', p25Status: 'RETAINED', p25RetPrice: 11.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 23, p25BuyTeam: 'LSG', p25BuyPrice: 11.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'LSG', p26RetPrice: 11.0, p27Status: 'RETAINED', p27Team: 'LSG', p27RetPrice: 11.0 },
  { slug: 'mohsin-khan', name: 'Mohsin Khan', nat: 'India', role: 'BOWLER', bat: 'Left-hand bat', bowl: 'Left-arm fast-medium', capped: false, p25Prev: 'LSG', p25Status: 'RETAINED', p25RetPrice: 4.0, p25Base: 0.3, p25Set: 'RETENTION_POOL', p25Order: 24, p25BuyTeam: 'LSG', p25BuyPrice: 4.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'LSG', p26RetPrice: 4.0, p27Status: 'RETAINED', p27Team: 'LSG', p27RetPrice: 4.0 },
  { slug: 'ayush-badoni', name: 'Ayush Badoni', nat: 'India', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: false, p25Prev: 'LSG', p25Status: 'RETAINED', p25RetPrice: 4.0, p25Base: 0.3, p25Set: 'RETENTION_POOL', p25Order: 25, p25BuyTeam: 'LSG', p25BuyPrice: 4.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'LSG', p26RetPrice: 4.0, p27Status: 'RETAINED', p27Team: 'LSG', p27RetPrice: 4.0 },

  // MI
  { slug: 'jasprit-bumrah', name: 'Jasprit Bumrah', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: 'MI', p25Status: 'RETAINED', p25RetPrice: 18.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 26, p25BuyTeam: 'MI', p25BuyPrice: 18.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'MI', p26RetPrice: 18.0, p27Status: 'RETAINED', p27Team: 'MI', p27RetPrice: 18.0 },
  { slug: 'suryakumar-yadav', name: 'Suryakumar Yadav', nat: 'India', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm medium', capped: true, p25Prev: 'MI', p25Status: 'RETAINED', p25RetPrice: 16.35, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 27, p25BuyTeam: 'MI', p25BuyPrice: 16.35, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'MI', p26RetPrice: 16.35, p27Status: 'RETAINED', p27Team: 'MI', p27RetPrice: 16.35 },
  { slug: 'hardik-pandya', name: 'Hardik Pandya', nat: 'India', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm fast-medium', capped: true, p25Prev: 'MI', p25Status: 'RETAINED', p25RetPrice: 16.35, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 28, p25BuyTeam: 'MI', p25BuyPrice: 16.35, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'MI', p26RetPrice: 16.35, p27Status: 'TRADED', p27Team: 'PBKS', p27RetPrice: 18.0 },
  { slug: 'rohit-sharma', name: 'Rohit Sharma', nat: 'India', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'MI', p25Status: 'RETAINED', p25RetPrice: 16.3, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 29, p25BuyTeam: 'MI', p25BuyPrice: 16.3, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'MI', p26RetPrice: 16.3, p27Status: 'RETAINED', p27Team: 'MI', p27RetPrice: 16.3 },
  { slug: 'tilak-varma', name: 'Tilak Varma', nat: 'India', role: 'BATTER', bat: 'Left-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'MI', p25Status: 'RETAINED', p25RetPrice: 8.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 30, p25BuyTeam: 'MI', p25BuyPrice: 8.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'MI', p26RetPrice: 8.0, p27Status: 'RETAINED', p27Team: 'MI', p27RetPrice: 8.0 },

  // PBKS
  { slug: 'shashank-singh', name: 'Shashank Singh', nat: 'India', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm medium', capped: false, p25Prev: 'PBKS', p25Status: 'RETAINED', p25RetPrice: 5.5, p25Base: 0.3, p25Set: 'RETENTION_POOL', p25Order: 31, p25BuyTeam: 'PBKS', p25BuyPrice: 5.5, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'PBKS', p26RetPrice: 5.5, p27Status: 'RETAINED', p27Team: 'PBKS', p27RetPrice: 5.5 },
  { slug: 'prabhsimran-singh', name: 'Prabhsimran Singh', nat: 'India', role: 'WICKETKEEPER', bat: 'Right-hand bat', bowl: 'None', capped: false, p25Prev: 'PBKS', p25Status: 'RETAINED', p25RetPrice: 4.0, p25Base: 0.3, p25Set: 'RETENTION_POOL', p25Order: 32, p25BuyTeam: 'PBKS', p25BuyPrice: 4.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'PBKS', p26RetPrice: 4.0, p27Status: 'RETAINED', p27Team: 'PBKS', p27RetPrice: 4.0 },

  // RR
  { slug: 'sanju-samson', name: 'Sanju Samson', nat: 'India', role: 'WICKETKEEPER', bat: 'Right-hand bat', bowl: 'None', capped: true, p25Prev: 'RR', p25Status: 'RETAINED', p25RetPrice: 18.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 33, p25BuyTeam: 'RR', p25BuyPrice: 18.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'RR', p26RetPrice: 18.0, p27Status: 'TRADED', p27Team: 'CSK', p27RetPrice: 18.0 },
  { slug: 'yashasvi-jaiswal', name: 'Yashasvi Jaiswal', nat: 'India', role: 'BATTER', bat: 'Left-hand bat', bowl: 'Right-arm legbreak', capped: true, p25Prev: 'RR', p25Status: 'RETAINED', p25RetPrice: 18.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 34, p25BuyTeam: 'RR', p25BuyPrice: 18.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'RR', p26RetPrice: 18.0, p27Status: 'RETAINED', p27Team: 'RR', p27RetPrice: 18.0 },
  { slug: 'riyan-parag', name: 'Riyan Parag', nat: 'India', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm legbreak', capped: true, p25Prev: 'RR', p25Status: 'RETAINED', p25RetPrice: 14.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 35, p25BuyTeam: 'RR', p25BuyPrice: 14.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'RR', p26RetPrice: 14.0, p27Status: 'RETAINED', p27Team: 'RR', p27RetPrice: 14.0 },
  { slug: 'dhruv-jurel', name: 'Dhruv Jurel', nat: 'India', role: 'WICKETKEEPER', bat: 'Right-hand bat', bowl: 'None', capped: true, p25Prev: 'RR', p25Status: 'RETAINED', p25RetPrice: 14.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 36, p25BuyTeam: 'RR', p25BuyPrice: 14.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'RR', p26RetPrice: 14.0, p27Status: 'RETAINED', p27Team: 'RR', p27RetPrice: 14.0 },
  { slug: 'shimron-hetmyer', name: 'Shimron Hetmyer', nat: 'West Indies', role: 'BATTER', bat: 'Left-hand bat', bowl: 'None', capped: true, p25Prev: 'RR', p25Status: 'RETAINED', p25RetPrice: 11.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 37, p25BuyTeam: 'RR', p25BuyPrice: 11.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'RR', p26RetPrice: 11.0, p27Status: 'RELEASED', p27Team: 'RR', p27Base: 2.0 },
  { slug: 'sandeep-sharma', name: 'Sandeep Sharma', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm medium', capped: false, p25Prev: 'RR', p25Status: 'RETAINED', p25RetPrice: 4.0, p25Base: 0.3, p25Set: 'RETENTION_POOL', p25Order: 38, p25BuyTeam: 'RR', p25BuyPrice: 4.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'RR', p26RetPrice: 4.0, p27Status: 'RETAINED', p27Team: 'RR', p27RetPrice: 4.0 },

  // RCB
  { slug: 'virat-kohli', name: 'Virat Kohli', nat: 'India', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm medium', capped: true, p25Prev: 'RCB', p25Status: 'RETAINED', p25RetPrice: 21.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 39, p25BuyTeam: 'RCB', p25BuyPrice: 21.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'RCB', p26RetPrice: 21.0, p27Status: 'RETAINED', p27Team: 'RCB', p27RetPrice: 21.0 },
  { slug: 'rajat-patidar', name: 'Rajat Patidar', nat: 'India', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'RCB', p25Status: 'RETAINED', p25RetPrice: 11.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 40, p25BuyTeam: 'RCB', p25BuyPrice: 11.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'RCB', p26RetPrice: 11.0, p27Status: 'RETAINED', p27Team: 'RCB', p27RetPrice: 11.0 },
  { slug: 'yash-dayal', name: 'Yash Dayal', nat: 'India', role: 'BOWLER', bat: 'Left-hand bat', bowl: 'Left-arm fast-medium', capped: false, p25Prev: 'RCB', p25Status: 'RETAINED', p25RetPrice: 5.0, p25Base: 0.3, p25Set: 'RETENTION_POOL', p25Order: 41, p25BuyTeam: 'RCB', p25BuyPrice: 5.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'RCB', p26RetPrice: 5.0, p27Status: 'RETAINED', p27Team: 'RCB', p27RetPrice: 5.0 },

  // SRH
  { slug: 'heinrich-klaasen', name: 'Heinrich Klaasen', nat: 'South Africa', role: 'WICKETKEEPER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'SRH', p25Status: 'RETAINED', p25RetPrice: 23.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 42, p25BuyTeam: 'SRH', p25BuyPrice: 23.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'SRH', p26RetPrice: 23.0, p27Status: 'RETAINED', p27Team: 'SRH', p27RetPrice: 23.0 },
  { slug: 'pat-cummins', name: 'Pat Cummins', nat: 'Australia', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: 'SRH', p25Status: 'RETAINED', p25RetPrice: 18.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 43, p25BuyTeam: 'SRH', p25BuyPrice: 18.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'SRH', p26RetPrice: 18.0, p27Status: 'RETAINED', p27Team: 'SRH', p27RetPrice: 18.0 },
  { slug: 'abhishek-sharma', name: 'Abhishek Sharma', nat: 'India', role: 'ALL_ROUNDER', bat: 'Left-hand bat', bowl: 'Slow left-arm orthodox', capped: true, p25Prev: 'SRH', p25Status: 'RETAINED', p25RetPrice: 14.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 44, p25BuyTeam: 'SRH', p25BuyPrice: 14.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'SRH', p26RetPrice: 14.0, p27Status: 'RETAINED', p27Team: 'SRH', p27RetPrice: 14.0 },
  { slug: 'travis-head', name: 'Travis Head', nat: 'Australia', role: 'BATTER', bat: 'Left-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'SRH', p25Status: 'RETAINED', p25RetPrice: 14.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 45, p25BuyTeam: 'SRH', p25BuyPrice: 14.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'SRH', p26RetPrice: 14.0, p27Status: 'RELEASED', p27Team: 'SRH', p27Base: 2.0 },
  { slug: 'nitish-kumar-reddy', name: 'Nitish Kumar Reddy', nat: 'India', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm fast-medium', capped: true, p25Prev: 'SRH', p25Status: 'RETAINED', p25RetPrice: 6.0, p25Base: 2.0, p25Set: 'RETENTION_POOL', p25Order: 46, p25BuyTeam: 'SRH', p25BuyPrice: 6.0, p25Acq: 'RETAINED', p26Status: 'RETAINED', p26Team: 'SRH', p26RetPrice: 6.0, p27Status: 'RETAINED', p27Team: 'SRH', p27RetPrice: 6.0 },

  // ============ MARQUEE SET 1 & SET 2 (2025 MEGA AUCTION) ============
  { slug: 'rishabh-pant', name: 'Rishabh Pant', nat: 'India', role: 'WICKETKEEPER', bat: 'Left-hand bat', bowl: 'None', capped: true, p25Prev: 'DC', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'MARQUEE_1', p25Order: 1, p25BuyTeam: 'LSG', p25BuyPrice: 27.0, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'LSG', p26RetPrice: 27.0, p27Status: 'TRADED', p27Team: 'DC', p27RetPrice: 27.0 },
  { slug: 'shreyas-iyer', name: 'Shreyas Iyer', nat: 'India', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm legbreak', capped: true, p25Prev: 'KKR', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'MARQUEE_1', p25Order: 2, p25BuyTeam: 'PBKS', p25BuyPrice: 26.75, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'PBKS', p26RetPrice: 26.75, p27Status: 'RETAINED', p27Team: 'PBKS', p27RetPrice: 26.75 },
  { slug: 'jos-buttler', name: 'Jos Buttler', nat: 'England', role: 'WICKETKEEPER', bat: 'Right-hand bat', bowl: 'None', capped: true, p25Prev: 'RR', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'MARQUEE_1', p25Order: 3, p25BuyTeam: 'GT', p25BuyPrice: 15.75, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'GT', p26RetPrice: 15.75, p27Status: 'RETAINED', p27Team: 'GT', p27RetPrice: 15.75 },
  { slug: 'kagiso-rabada', name: 'Kagiso Rabada', nat: 'South Africa', role: 'BOWLER', bat: 'Left-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: 'PBKS', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'MARQUEE_1', p25Order: 4, p25BuyTeam: 'GT', p25BuyPrice: 10.75, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'GT', p26RetPrice: 10.75, p27Status: 'RETAINED', p27Team: 'GT', p27RetPrice: 10.75 },
  { slug: 'arshdeep-singh', name: 'Arshdeep Singh', nat: 'India', role: 'BOWLER', bat: 'Left-hand bat', bowl: 'Left-arm fast-medium', capped: true, p25Prev: 'PBKS', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'MARQUEE_1', p25Order: 5, p25BuyTeam: 'PBKS', p25BuyPrice: 18.0, p25Acq: 'RTM', p26Status: 'RETAINED', p26Team: 'PBKS', p26RetPrice: 18.0, p27Status: 'TRADED', p27Team: 'MI', p27RetPrice: 18.0 },
  { slug: 'mitchell-starc', name: 'Mitchell Starc', nat: 'Australia', role: 'BOWLER', bat: 'Left-hand bat', bowl: 'Left-arm fast', capped: true, p25Prev: 'KKR', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'MARQUEE_1', p25Order: 6, p25BuyTeam: 'DC', p25BuyPrice: 11.75, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'DC', p26RetPrice: 11.75, p27Status: 'RELEASED', p27Team: 'DC', p27Base: 2.0 },

  { slug: 'yuzvendra-chahal', name: 'Yuzvendra Chahal', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm legbreak', capped: true, p25Prev: 'RR', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'MARQUEE_2', p25Order: 7, p25BuyTeam: 'PBKS', p25BuyPrice: 18.0, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'PBKS', p26RetPrice: 18.0, p27Status: 'RETAINED', p27Team: 'PBKS', p27RetPrice: 18.0 },
  { slug: 'liam-livingstone', name: 'Liam Livingstone', nat: 'England', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm legbreak', capped: true, p25Prev: 'PBKS', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'MARQUEE_2', p25Order: 8, p25BuyTeam: 'RCB', p25BuyPrice: 8.75, p25Acq: 'AUCTION_BUY', p26Status: 'RELEASED', p26Team: 'RCB', p26Base: 2.0, p26BuyTeam: 'SRH', p26BuyPrice: 13.0, p27Status: 'TRADED', p27Team: 'CSK', p27RetPrice: 13.0 },
  { slug: 'david-miller', name: 'David Miller', nat: 'South Africa', role: 'BATTER', bat: 'Left-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'GT', p25Status: 'AVAILABLE', p25Base: 1.5, p25Set: 'MARQUEE_2', p25Order: 9, p25BuyTeam: 'LSG', p25BuyPrice: 7.5, p25Acq: 'AUCTION_BUY', p26Status: 'RELEASED', p26Team: 'LSG', p26Base: 2.0, p26BuyTeam: 'DC', p26BuyPrice: 2.0, p27Status: 'RETAINED', p27Team: 'DC', p27RetPrice: 2.0 },
  { slug: 'kl-rahul', name: 'KL Rahul', nat: 'India', role: 'WICKETKEEPER', bat: 'Right-hand bat', bowl: 'None', capped: true, p25Prev: 'LSG', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'MARQUEE_2', p25Order: 10, p25BuyTeam: 'DC', p25BuyPrice: 14.0, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'DC', p26RetPrice: 14.0, p27Status: 'RETAINED', p27Team: 'DC', p27RetPrice: 14.0 },
  { slug: 'mohammed-shami', name: 'Mohammed Shami', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: 'GT', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'MARQUEE_2', p25Order: 11, p25BuyTeam: 'SRH', p25BuyPrice: 10.0, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'LSG', p26RetPrice: 10.0, p27Status: 'TRADED', p27Team: 'RR', p27RetPrice: 10.0 },
  { slug: 'mohammed-siraj', name: 'Mohammed Siraj', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: 'RCB', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'MARQUEE_2', p25Order: 12, p25BuyTeam: 'GT', p25BuyPrice: 12.25, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'GT', p26RetPrice: 12.25, p27Status: 'RETAINED', p27Team: 'GT', p27RetPrice: 12.25 },

  // ============ BATTERS SET 1 & 2 ============
  { slug: 'harry-brook', name: 'Harry Brook', nat: 'England', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm medium', capped: true, p25Prev: 'DC', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'BATTERS_1', p25Order: 13, p25BuyTeam: 'DC', p25BuyPrice: 6.25, p25Acq: 'AUCTION_BUY' },
  { slug: 'devon-conway', name: 'Devon Conway', nat: 'New Zealand', role: 'BATTER', bat: 'Left-hand bat', bowl: 'Right-arm medium', capped: true, p25Prev: 'CSK', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'BATTERS_1', p25Order: 14, p25BuyTeam: 'CSK', p25BuyPrice: 6.25, p25Acq: 'AUCTION_BUY' },
  { slug: 'jake-fraser-mcgurk', name: 'Jake Fraser-McGurk', nat: 'Australia', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm legbreak', capped: true, p25Prev: 'DC', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'BATTERS_1', p25Order: 15, p25BuyTeam: 'DC', p25BuyPrice: 9.0, p25Acq: 'RTM' },
  { slug: 'aiden-markram', name: 'Aiden Markram', nat: 'South Africa', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'SRH', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'BATTERS_1', p25Order: 16, p25BuyTeam: 'LSG', p25BuyPrice: 2.0, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'LSG', p26RetPrice: 2.0 },
  { slug: 'devdutt-padikkal', name: 'Devdutt Padikkal', nat: 'India', role: 'BATTER', bat: 'Left-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'LSG', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'BATTERS_1', p25Order: 17, p25BuyTeam: 'RCB', p25BuyPrice: 2.0, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'RCB', p26RetPrice: 2.0, p27Status: 'RETAINED', p27Team: 'RCB', p27RetPrice: 2.0 },
  { slug: 'rahul-tripathi', name: 'Rahul Tripathi', nat: 'India', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm medium', capped: true, p25Prev: 'SRH', p25Status: 'AVAILABLE', p25Base: 0.75, p25Set: 'BATTERS_1', p25Order: 18, p25BuyTeam: 'CSK', p25BuyPrice: 3.4, p25Acq: 'AUCTION_BUY', p27Status: 'RELEASED', p27Team: 'KKR', p27Base: 0.75 },
  { slug: 'david-warner', name: 'David Warner', nat: 'Australia', role: 'BATTER', bat: 'Left-hand bat', bowl: 'Right-arm legbreak', capped: true, p25Prev: 'DC', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'BATTERS_1', p25Order: 19, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD' },
  { slug: 'kane-williamson', name: 'Kane Williamson', nat: 'New Zealand', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'GT', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'BATTERS_1', p25Order: 20, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD' },
  { slug: 'steve-smith', name: 'Steve Smith', nat: 'Australia', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm legbreak', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'BATTERS_2', p25Order: 21, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD' },
  { slug: 'faf-du-plessis', name: 'Faf du Plessis', nat: 'South Africa', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm legbreak', capped: true, p25Prev: 'RCB', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'BATTERS_2', p25Order: 22, p25BuyTeam: 'DC', p25BuyPrice: 2.0, p25Acq: 'AUCTION_BUY' },
  { slug: 'ajinkya-rahane', name: 'Ajinkya Rahane', nat: 'India', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm medium', capped: true, p25Prev: 'CSK', p25Status: 'AVAILABLE', p25Base: 1.5, p25Set: 'BATTERS_2', p25Order: 23, p25BuyTeam: 'KKR', p25BuyPrice: 1.5, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'KKR', p26RetPrice: 1.5 },
  { slug: 'manish-pandey', name: 'Manish Pandey', nat: 'India', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm medium', capped: true, p25Prev: 'KKR', p25Status: 'AVAILABLE', p25Base: 0.75, p25Set: 'BATTERS_2', p25Order: 24, p25BuyTeam: 'KKR', p25BuyPrice: 0.75, p25Acq: 'AUCTION_BUY' },
  { slug: 'rovman-powell', name: 'Rovman Powell', nat: 'West Indies', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm fast-medium', capped: true, p25Prev: 'RR', p25Status: 'AVAILABLE', p25Base: 1.5, p25Set: 'BATTERS_2', p25Order: 25, p25BuyTeam: 'KKR', p25BuyPrice: 1.5, p25Acq: 'AUCTION_BUY' },
  { slug: 'prithvi-shaw', name: 'Prithvi Shaw', nat: 'India', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'DC', p25Status: 'AVAILABLE', p25Base: 0.75, p25Set: 'BATTERS_2', p25Order: 26, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD', p26Status: 'AVAILABLE', p26Base: 0.75, p26BuyTeam: 'DC', p26BuyPrice: 0.75, p27Status: 'RETAINED', p27Team: 'DC', p27RetPrice: 0.75 },
  { slug: 'nitish-rana', name: 'Nitish Rana', nat: 'India', role: 'BATTER', bat: 'Left-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'KKR', p25Status: 'AVAILABLE', p25Base: 1.5, p25Set: 'BATTERS_2', p25Order: 27, p25BuyTeam: 'RR', p25BuyPrice: 4.2, p25Acq: 'AUCTION_BUY', p27Status: 'RELEASED', p27Team: 'DC', p27Base: 1.5 },
  { slug: 'tim-david', name: 'Tim David', nat: 'Australia', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'MI', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'BATTERS_2', p25Order: 28, p25BuyTeam: 'RCB', p25BuyPrice: 3.0, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'RCB', p26RetPrice: 3.0, p27Status: 'RETAINED', p27Team: 'RCB', p27RetPrice: 3.0 },

  // ============ ALL-ROUNDERS SET 1 & 2 ============
  { slug: 'venkatesh-iyer', name: 'Venkatesh Iyer', nat: 'India', role: 'ALL_ROUNDER', bat: 'Left-hand bat', bowl: 'Right-arm medium', capped: true, p25Prev: 'KKR', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'ALLROUNDERS_1', p25Order: 29, p25BuyTeam: 'KKR', p25BuyPrice: 23.75, p25Acq: 'AUCTION_BUY', p26Status: 'RELEASED', p26Team: 'KKR', p26Base: 2.0, p26BuyTeam: 'RCB', p26BuyPrice: 7.0, p27Status: 'RETAINED', p27Team: 'RCB', p27RetPrice: 7.0 },
  { slug: 'ravichandran-ashwin', name: 'Ravichandran Ashwin', nat: 'India', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'RR', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'ALLROUNDERS_1', p25Order: 30, p25BuyTeam: 'CSK', p25BuyPrice: 9.75, p25Acq: 'AUCTION_BUY' },
  { slug: 'marcus-stoinis', name: 'Marcus Stoinis', nat: 'Australia', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm medium', capped: true, p25Prev: 'LSG', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'ALLROUNDERS_1', p25Order: 31, p25BuyTeam: 'PBKS', p25BuyPrice: 11.0, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'PBKS', p26RetPrice: 11.0, p27Status: 'RETAINED', p27Team: 'PBKS', p27RetPrice: 11.0 },
  { slug: 'glenn-maxwell', name: 'Glenn Maxwell', nat: 'Australia', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'RCB', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'ALLROUNDERS_1', p25Order: 32, p25BuyTeam: 'PBKS', p25BuyPrice: 4.2, p25Acq: 'AUCTION_BUY', p26Status: 'RELEASED', p26Team: 'PBKS', p26Base: 2.0, p27Status: 'AVAILABLE', p27Base: 2.0 },
  { slug: 'mitchell-marsh', name: 'Mitchell Marsh', nat: 'Australia', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm fast-medium', capped: true, p25Prev: 'DC', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'ALLROUNDERS_1', p25Order: 33, p25BuyTeam: 'LSG', p25BuyPrice: 3.4, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'LSG', p26RetPrice: 3.4 },
  { slug: 'rachin-ravindra', name: 'Rachin Ravindra', nat: 'New Zealand', role: 'ALL_ROUNDER', bat: 'Left-hand bat', bowl: 'Slow left-arm orthodox', capped: true, p25Prev: 'CSK', p25Status: 'AVAILABLE', p25Base: 1.5, p25Set: 'ALLROUNDERS_1', p25Order: 34, p25BuyTeam: 'CSK', p25BuyPrice: 4.0, p25Acq: 'RTM', p26Status: 'RELEASED', p26Team: 'CSK', p26Base: 2.0, p26BuyTeam: 'KKR', p26BuyPrice: 2.0, p27Status: 'RELEASED', p27Team: 'KKR', p27Base: 2.0 },
  { slug: 'harshal-patel', name: 'Harshal Patel', nat: 'India', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm medium', capped: true, p25Prev: 'PBKS', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'ALLROUNDERS_1', p25Order: 35, p25BuyTeam: 'SRH', p25BuyPrice: 8.0, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'SRH', p26RetPrice: 8.0 },
  { slug: 'krunal-pandya', name: 'Krunal Pandya', nat: 'India', role: 'ALL_ROUNDER', bat: 'Left-hand bat', bowl: 'Slow left-arm orthodox', capped: true, p25Prev: 'LSG', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'ALLROUNDERS_1', p25Order: 36, p25BuyTeam: 'RCB', p25BuyPrice: 5.75, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'RCB', p26RetPrice: 5.75, p27Status: 'RETAINED', p27Team: 'RCB', p27RetPrice: 5.75 },
  { slug: 'washington-sundar', name: 'Washington Sundar', nat: 'India', role: 'ALL_ROUNDER', bat: 'Left-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'SRH', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'ALLROUNDERS_1', p25Order: 37, p25BuyTeam: 'GT', p25BuyPrice: 3.2, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'GT', p26RetPrice: 3.2, p27Status: 'RETAINED', p27Team: 'GT', p27RetPrice: 3.2 },
  { slug: 'sam-curran', name: 'Sam Curran', nat: 'England', role: 'ALL_ROUNDER', bat: 'Left-hand bat', bowl: 'Left-arm medium-fast', capped: true, p25Prev: 'PBKS', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'ALLROUNDERS_2', p25Order: 38, p25BuyTeam: 'CSK', p25BuyPrice: 2.4, p25Acq: 'AUCTION_BUY', p27Status: 'TRADED', p27Team: 'LSG', p27RetPrice: 2.4 },
  { slug: 'marco-jansen', name: 'Marco Jansen', nat: 'South Africa', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Left-arm fast', capped: true, p25Prev: 'SRH', p25Status: 'AVAILABLE', p25Base: 1.25, p25Set: 'ALLROUNDERS_2', p25Order: 39, p25BuyTeam: 'PBKS', p25BuyPrice: 7.0, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'PBKS', p26RetPrice: 7.0 },
  { slug: 'will-jacks', name: 'Will Jacks', nat: 'England', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'RCB', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'ALLROUNDERS_2', p25Order: 40, p25BuyTeam: 'MI', p25BuyPrice: 5.25, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'MI', p26RetPrice: 5.25, p27Status: 'RETAINED', p27Team: 'MI', p27RetPrice: 5.25 },
  { slug: 'mitchell-santner', name: 'Mitchell Santner', nat: 'New Zealand', role: 'ALL_ROUNDER', bat: 'Left-hand bat', bowl: 'Slow left-arm orthodox', capped: true, p25Prev: 'CSK', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'ALLROUNDERS_2', p25Order: 41, p25BuyTeam: 'MI', p25BuyPrice: 2.0, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'MI', p26RetPrice: 2.0, p27Status: 'RETAINED', p27Team: 'MI', p27RetPrice: 2.0 },
  { slug: 'glenn-phillips', name: 'Glenn Phillips', nat: 'New Zealand', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'SRH', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'ALLROUNDERS_2', p25Order: 42, p25BuyTeam: 'GT', p25BuyPrice: 2.0, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'GT', p26RetPrice: 2.0, p27Status: 'RETAINED', p27Team: 'GT', p27RetPrice: 2.0 },
  { slug: 'daryl-mitchell', name: 'Daryl Mitchell', nat: 'New Zealand', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm medium', capped: true, p25Prev: 'CSK', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'ALLROUNDERS_2', p25Order: 43, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD' },
  { slug: 'shardul-thakur', name: 'Shardul Thakur', nat: 'India', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm medium', capped: true, p25Prev: 'CSK', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'ALLROUNDERS_2', p25Order: 44, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD', p27Status: 'RETAINED', p27Team: 'MI', p27RetPrice: 2.0 },
  { slug: 'cameron-green', name: 'Cameron Green', nat: 'Australia', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm fast-medium', capped: true, p25Prev: 'RCB', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'ALLROUNDERS_2', p25Order: 45, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD', p26Status: 'AVAILABLE', p26Base: 2.0, p26BuyTeam: 'KKR', p26BuyPrice: 25.2, p27Status: 'RETAINED', p27Team: 'KKR', p27RetPrice: 25.2 },
  { slug: 'jason-holder', name: 'Jason Holder', nat: 'West Indies', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm fast-medium', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 1.5, p25Set: 'ALLROUNDERS_2', p25Order: 46, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD', p26Status: 'AVAILABLE', p26Base: 2.0, p26BuyTeam: 'GT', p26BuyPrice: 7.0, p27Status: 'RETAINED', p27Team: 'GT', p27RetPrice: 7.0 },

  // ============ WICKETKEEPERS SET 1 & 2 ============
  { slug: 'ishan-kishan', name: 'Ishan Kishan', nat: 'India', role: 'WICKETKEEPER', bat: 'Left-hand bat', bowl: 'None', capped: true, p25Prev: 'MI', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'WICKETKEEPERS_1', p25Order: 47, p25BuyTeam: 'SRH', p25BuyPrice: 11.25, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'SRH', p26RetPrice: 11.25 },
  { slug: 'phil-salt', name: 'Phil Salt', nat: 'England', role: 'WICKETKEEPER', bat: 'Right-hand bat', bowl: 'None', capped: true, p25Prev: 'KKR', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'WICKETKEEPERS_1', p25Order: 48, p25BuyTeam: 'RCB', p25BuyPrice: 11.5, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'RCB', p26RetPrice: 11.5, p27Status: 'RETAINED', p27Team: 'RCB', p27RetPrice: 11.5 },
  { slug: 'jitesh-sharma', name: 'Jitesh Sharma', nat: 'India', role: 'WICKETKEEPER', bat: 'Right-hand bat', bowl: 'None', capped: true, p25Prev: 'PBKS', p25Status: 'AVAILABLE', p25Base: 1.0, p25Set: 'WICKETKEEPERS_1', p25Order: 49, p25BuyTeam: 'RCB', p25BuyPrice: 11.0, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'RCB', p26RetPrice: 11.0, p27Status: 'RETAINED', p27Team: 'RCB', p27RetPrice: 11.0 },
  { slug: 'quinton-de-kock', name: 'Quinton de Kock', nat: 'South Africa', role: 'WICKETKEEPER', bat: 'Left-hand bat', bowl: 'None', capped: true, p25Prev: 'LSG', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'WICKETKEEPERS_1', p25Order: 50, p25BuyTeam: 'KKR', p25BuyPrice: 3.6, p25Acq: 'AUCTION_BUY', p26Status: 'RELEASED', p26Team: 'KKR', p26Base: 2.0, p27Status: 'RETAINED', p27Team: 'MI', p27RetPrice: 2.0 },
  { slug: 'josh-inglis', name: 'Josh Inglis', nat: 'Australia', role: 'WICKETKEEPER', bat: 'Right-hand bat', bowl: 'None', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'WICKETKEEPERS_1', p25Order: 51, p25BuyTeam: 'PBKS', p25BuyPrice: 2.6, p25Acq: 'AUCTION_BUY', p26Status: 'RELEASED', p26Team: 'PBKS', p26Base: 2.0, p26BuyTeam: 'LSG', p26BuyPrice: 8.6 },
  { slug: 'ryan-rickelton', name: 'Ryan Rickelton', nat: 'South Africa', role: 'WICKETKEEPER', bat: 'Left-hand bat', bowl: 'None', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 1.0, p25Set: 'WICKETKEEPERS_1', p25Order: 52, p25BuyTeam: 'MI', p25BuyPrice: 1.0, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'MI', p26RetPrice: 1.0, p27Status: 'RETAINED', p27Team: 'MI', p27RetPrice: 1.0 },
  { slug: 'jonny-bairstow', name: 'Jonny Bairstow', nat: 'England', role: 'WICKETKEEPER', bat: 'Right-hand bat', bowl: 'None', capped: true, p25Prev: 'PBKS', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'WICKETKEEPERS_1', p25Order: 53, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD' },
  { slug: 'ben-duckett', name: 'Ben Duckett', nat: 'England', role: 'WICKETKEEPER', bat: 'Left-hand bat', bowl: 'None', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'WICKETKEEPERS_1', p25Order: 54, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD', p26Status: 'AVAILABLE', p26Base: 2.0, p26BuyTeam: 'DC', p26BuyPrice: 2.0, p27Status: 'RELEASED', p27Team: 'DC', p27Base: 2.0 },

  // ============ FAST BOWLERS SET 1 & 2 ============
  { slug: 'trent-boult', name: 'Trent Boult', nat: 'New Zealand', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Left-arm fast-medium', capped: true, p25Prev: 'RR', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'FAST_BOWLERS_1', p25Order: 55, p25BuyTeam: 'MI', p25BuyPrice: 12.5, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'MI', p26RetPrice: 12.5, p27Status: 'RELEASED', p27Team: 'MI', p27Base: 2.0 },
  { slug: 'jofra-archer', name: 'Jofra Archer', nat: 'England', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: 'MI', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'FAST_BOWLERS_1', p25Order: 56, p25BuyTeam: 'RR', p25BuyPrice: 12.5, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'RR', p26RetPrice: 12.5 },
  { slug: 'josh-hazlewood', name: 'Josh Hazlewood', nat: 'Australia', role: 'BOWLER', bat: 'Left-hand bat', bowl: 'Right-arm fast-medium', capped: true, p25Prev: 'RCB', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'FAST_BOWLERS_1', p25Order: 57, p25BuyTeam: 'RCB', p25BuyPrice: 12.5, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'RCB', p26RetPrice: 12.5, p27Status: 'RETAINED', p27Team: 'RCB', p27RetPrice: 12.5 },
  { slug: 'bhuvneshwar-kumar', name: 'Bhuvneshwar Kumar', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm medium', capped: true, p25Prev: 'SRH', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'FAST_BOWLERS_1', p25Order: 58, p25BuyTeam: 'RCB', p25BuyPrice: 10.75, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'RCB', p26RetPrice: 10.75, p27Status: 'RETAINED', p27Team: 'RCB', p27RetPrice: 10.75 },
  { slug: 't-natarajan', name: 'T. Natarajan', nat: 'India', role: 'BOWLER', bat: 'Left-hand bat', bowl: 'Left-arm fast-medium', capped: true, p25Prev: 'SRH', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'FAST_BOWLERS_1', p25Order: 59, p25BuyTeam: 'DC', p25BuyPrice: 10.75, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'DC', p26RetPrice: 10.75, p27Status: 'TRADED', p27Team: 'SRH', p27RetPrice: 10.75 },
  { slug: 'deepak-chahar', name: 'Deepak Chahar', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm medium', capped: true, p25Prev: 'CSK', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'FAST_BOWLERS_1', p25Order: 60, p25BuyTeam: 'MI', p25BuyPrice: 9.25, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'MI', p26RetPrice: 9.25, p27Status: 'RELEASED', p27Team: 'MI', p27Base: 2.0 },
  { slug: 'avesh-khan', name: 'Avesh Khan', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast-medium', capped: true, p25Prev: 'RR', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'FAST_BOWLERS_1', p25Order: 61, p25BuyTeam: 'LSG', p25BuyPrice: 9.75, p25Acq: 'AUCTION_BUY', p27Status: 'RELEASED', p27Team: 'LSG', p27Base: 2.0 },
  { slug: 'mukesh-kumar', name: 'Mukesh Kumar', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm medium', capped: true, p25Prev: 'DC', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'FAST_BOWLERS_1', p25Order: 62, p25BuyTeam: 'DC', p25BuyPrice: 8.0, p25Acq: 'RTM', p26Status: 'RETAINED', p26Team: 'DC', p26RetPrice: 8.0, p27Status: 'RETAINED', p27Team: 'DC', p27RetPrice: 8.0 },
  { slug: 'akash-deep', name: 'Akash Deep', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast-medium', capped: true, p25Prev: 'RCB', p25Status: 'AVAILABLE', p25Base: 1.0, p25Set: 'FAST_BOWLERS_1', p25Order: 63, p25BuyTeam: 'LSG', p25BuyPrice: 8.0, p25Acq: 'AUCTION_BUY', p27Status: 'RELEASED', p27Team: 'KKR', p27Base: 1.5 },
  { slug: 'anrich-nortje', name: 'Anrich Nortje', nat: 'South Africa', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: 'DC', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'FAST_BOWLERS_1', p25Order: 64, p25BuyTeam: 'KKR', p25BuyPrice: 6.5, p25Acq: 'AUCTION_BUY', p26Status: 'RELEASED', p26Team: 'KKR', p26Base: 2.0, p26BuyTeam: 'LSG', p26BuyPrice: 2.0, p27Status: 'RELEASED', p27Team: 'LSG', p27Base: 2.0 },
  { slug: 'tushar-deshpande', name: 'Tushar Deshpande', nat: 'India', role: 'BOWLER', bat: 'Left-hand bat', bowl: 'Right-arm medium', capped: true, p25Prev: 'CSK', p25Status: 'AVAILABLE', p25Base: 1.0, p25Set: 'FAST_BOWLERS_2', p25Order: 65, p25BuyTeam: 'RR', p25BuyPrice: 6.5, p25Acq: 'AUCTION_BUY', p27Status: 'RELEASED', p27Team: 'RR', p27Base: 1.5 },
  { slug: 'khaleel-ahmed', name: 'Khaleel Ahmed', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Left-arm fast-medium', capped: true, p25Prev: 'DC', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'FAST_BOWLERS_2', p25Order: 66, p25BuyTeam: 'CSK', p25BuyPrice: 4.8, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'CSK', p26RetPrice: 4.8, p27Status: 'TRADED', p27Team: 'SRH', p27RetPrice: 4.8 },
  { slug: 'prasidh-krishna', name: 'Prasidh Krishna', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: 'RR', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'FAST_BOWLERS_2', p25Order: 67, p25BuyTeam: 'GT', p25BuyPrice: 9.5, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'GT', p26RetPrice: 9.5, p27Status: 'RETAINED', p27Team: 'GT', p27RetPrice: 9.5 },
  { slug: 'lockie-ferguson', name: 'Lockie Ferguson', nat: 'New Zealand', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: 'RCB', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'FAST_BOWLERS_2', p25Order: 68, p25BuyTeam: 'PBKS', p25BuyPrice: 2.0, p25Acq: 'AUCTION_BUY', p27Status: 'RELEASED', p27Team: 'PBKS', p27Base: 2.0 },
  { slug: 'mustafizur-rahman', name: 'Mustafizur Rahman', nat: 'Bangladesh', role: 'BOWLER', bat: 'Left-hand bat', bowl: 'Left-arm fast-medium', capped: true, p25Prev: 'CSK', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'FAST_BOWLERS_2', p25Order: 69, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD', p26Status: 'AVAILABLE', p26Base: 2.0, p26BuyTeam: 'KKR', p26BuyPrice: 9.2, p27Status: 'RELEASED', p27Team: 'KKR', p27Base: 2.0 },
  { slug: 'nathan-ellis', name: 'Nathan Ellis', nat: 'Australia', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast-medium', capped: true, p25Prev: 'PBKS', p25Status: 'AVAILABLE', p25Base: 1.25, p25Set: 'FAST_BOWLERS_2', p25Order: 70, p25BuyTeam: 'CSK', p25BuyPrice: 2.0, p25Acq: 'AUCTION_BUY', p27Status: 'TRADED', p27Team: 'SRH', p27RetPrice: 2.0 },
  { slug: 'umesh-yadav', name: 'Umesh Yadav', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: 'GT', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'FAST_BOWLERS_2', p25Order: 71, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD' },
  { slug: 'matt-henry', name: 'Matt Henry', nat: 'New Zealand', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast-medium', capped: true, p25Prev: 'LSG', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'FAST_BOWLERS_2', p25Order: 72, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD', p26Status: 'AVAILABLE', p26Base: 2.0, p26BuyTeam: 'CSK', p26BuyPrice: 2.0, p27Status: 'RELEASED', p27Team: 'CSK', p27Base: 2.0 },
  { slug: 'lungi-ngidi', name: 'Lungi Ngidi', nat: 'South Africa', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: 'DC', p25Status: 'AVAILABLE', p25Base: 1.0, p25Set: 'FAST_BOWLERS_2', p25Order: 73, p25BuyTeam: 'RCB', p25BuyPrice: 1.0, p25Acq: 'AUCTION_BUY', p26Status: 'AVAILABLE', p26Base: 2.0, p26BuyTeam: 'DC', p26BuyPrice: 2.0, p27Status: 'RETAINED', p27Team: 'DC', p27RetPrice: 2.0 },

  // ============ SPINNERS SET 1 ============
  { slug: 'noor-ahmad', name: 'Noor Ahmad', nat: 'Afghanistan', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Left-arm wrist spin', capped: true, p25Prev: 'GT', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'SPINNERS_1', p25Order: 74, p25BuyTeam: 'CSK', p25BuyPrice: 10.0, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'CSK', p26RetPrice: 10.0, p27Status: 'RETAINED', p27Team: 'CSK', p27RetPrice: 10.0 },
  { slug: 'wanindu-hasaranga', name: 'Wanindu Hasaranga', nat: 'Sri Lanka', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm legbreak', capped: true, p25Prev: 'SRH', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'SPINNERS_1', p25Order: 75, p25BuyTeam: 'RR', p25BuyPrice: 5.25, p25Acq: 'AUCTION_BUY', p26Status: 'RELEASED', p26Team: 'RR', p26Base: 2.0, p26BuyTeam: 'LSG', p26BuyPrice: 2.0, p27Status: 'RELEASED', p27Team: 'LSG', p27Base: 2.0 },
  { slug: 'maheesh-theekshana', name: 'Maheesh Theekshana', nat: 'Sri Lanka', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'CSK', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'SPINNERS_1', p25Order: 76, p25BuyTeam: 'RR', p25BuyPrice: 4.4, p25Acq: 'AUCTION_BUY' },
  { slug: 'rahul-chahar', name: 'Rahul Chahar', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm legbreak', capped: true, p25Prev: 'PBKS', p25Status: 'AVAILABLE', p25Base: 1.0, p25Set: 'SPINNERS_1', p25Order: 77, p25BuyTeam: 'SRH', p25BuyPrice: 3.2, p25Acq: 'AUCTION_BUY', p26Status: 'RELEASED', p26Team: 'SRH', p26Base: 1.0, p26BuyTeam: 'CSK', p26BuyPrice: 5.2, p27Status: 'RETAINED', p27Team: 'CSK', p27RetPrice: 5.2 },
  { slug: 'adam-zampa', name: 'Adam Zampa', nat: 'Australia', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm legbreak', capped: true, p25Prev: 'RR', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'SPINNERS_1', p25Order: 78, p25BuyTeam: 'SRH', p25BuyPrice: 2.4, p25Acq: 'AUCTION_BUY', p26Status: 'RELEASED', p26Team: 'SRH', p26Base: 2.0 },
  { slug: 'allah-ghazanfar', name: 'AM Ghazanfar', nat: 'Afghanistan', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'KKR', p25Status: 'AVAILABLE', p25Base: 0.75, p25Set: 'SPINNERS_1', p25Order: 79, p25BuyTeam: 'MI', p25BuyPrice: 4.8, p25Acq: 'AUCTION_BUY', p27Status: 'RELEASED', p27Team: 'MI', p27Base: 1.0 },
  { slug: 'sai-kishore', name: 'R. Sai Kishore', nat: 'India', role: 'BOWLER', bat: 'Left-hand bat', bowl: 'Slow left-arm orthodox', capped: true, p25Prev: 'GT', p25Status: 'AVAILABLE', p25Base: 0.75, p25Set: 'SPINNERS_1', p25Order: 80, p25BuyTeam: 'GT', p25BuyPrice: 2.0, p25Acq: 'AUCTION_BUY', p27Status: 'RETAINED', p27Team: 'GT', p27RetPrice: 2.0 },
  { slug: 'piyush-chawla', name: 'Piyush Chawla', nat: 'India', role: 'BOWLER', bat: 'Left-hand bat', bowl: 'Right-arm legbreak', capped: true, p25Prev: 'MI', p25Status: 'AVAILABLE', p25Base: 0.5, p25Set: 'SPINNERS_1', p25Order: 81, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD' },

  // ============ UNCAPPED PLAYERS (INDIAN DOMESTIC & EMERGING) ============
  { slug: 'naman-dhir', name: 'Naman Dhir', nat: 'India', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: false, p25Prev: 'MI', p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_ALLROUNDERS', p25Order: 82, p25BuyTeam: 'MI', p25BuyPrice: 5.25, p25Acq: 'RTM', p26Status: 'RETAINED', p26Team: 'MI', p26RetPrice: 5.25, p27Status: 'RETAINED', p27Team: 'MI', p27RetPrice: 5.25 },
  { slug: 'nehal-wadhera', name: 'Nehal Wadhera', nat: 'India', role: 'BATTER', bat: 'Left-hand bat', bowl: 'Right-arm legbreak', capped: false, p25Prev: 'MI', p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BATTERS', p25Order: 83, p25BuyTeam: 'PBKS', p25BuyPrice: 4.2, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'PBKS', p26RetPrice: 4.2, p27Status: 'RELEASED', p27Team: 'PBKS', p27Base: 0.5 },
  { slug: 'angkrish-raghuvanshi', name: 'Angkrish Raghuvanshi', nat: 'India', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Slow left-arm orthodox', capped: false, p25Prev: 'KKR', p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BATTERS', p25Order: 84, p25BuyTeam: 'KKR', p25BuyPrice: 3.0, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'KKR', p26RetPrice: 3.0, p27Status: 'RETAINED', p27Team: 'KKR', p27RetPrice: 3.0 },
  { slug: 'ashutosh-sharma', name: 'Ashutosh Sharma', nat: 'India', role: 'BATTER', bat: 'Right-hand bat', bowl: 'None', capped: false, p25Prev: 'PBKS', p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BATTERS', p25Order: 85, p25BuyTeam: 'DC', p25BuyPrice: 3.8, p25Acq: 'AUCTION_BUY', p27Status: 'RETAINED', p27Team: 'DC', p27RetPrice: 3.8 },
  { slug: 'sameer-rizvi', name: 'Sameer Rizvi', nat: 'India', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: false, p25Prev: 'CSK', p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BATTERS', p25Order: 86, p25BuyTeam: 'DC', p25BuyPrice: 0.95, p25Acq: 'AUCTION_BUY', p27Status: 'RETAINED', p27Team: 'DC', p27RetPrice: 0.95 },
  { slug: 'vaibhav-suryavanshi', name: 'Vaibhav Suryavanshi', nat: 'India', role: 'BATTER', bat: 'Left-hand bat', bowl: 'Slow left-arm orthodox', capped: false, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BATTERS', p25Order: 87, p25BuyTeam: 'RR', p25BuyPrice: 1.1, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'RR', p26RetPrice: 1.1 },
  { slug: 'abdul-samad', name: 'Abdul Samad', nat: 'India', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm legbreak', capped: false, p25Prev: 'SRH', p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BATTERS', p25Order: 88, p25BuyTeam: 'LSG', p25BuyPrice: 4.2, p25Acq: 'AUCTION_BUY' },
  { slug: 'anshul-kamboj', name: 'Anshul Kamboj', nat: 'India', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm medium', capped: false, p25Prev: 'MI', p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_ALLROUNDERS', p25Order: 89, p25BuyTeam: 'CSK', p25BuyPrice: 3.4, p25Acq: 'AUCTION_BUY', p27Status: 'RETAINED', p27Team: 'CSK', p27RetPrice: 3.4 },
  { slug: 'rasikh-dar', name: 'Rasikh Dar', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm medium', capped: false, p25Prev: 'DC', p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BOWLERS', p25Order: 90, p25BuyTeam: 'RCB', p25BuyPrice: 6.0, p25Acq: 'AUCTION_BUY' },
  { slug: 'suyash-sharma', name: 'Suyash Sharma', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm legbreak', capped: false, p25Prev: 'KKR', p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BOWLERS', p25Order: 91, p25BuyTeam: 'RCB', p25BuyPrice: 2.6, p25Acq: 'AUCTION_BUY', p27Status: 'RETAINED', p27Team: 'RCB', p27RetPrice: 2.6 },
  { slug: 'vaibhav-arora', name: 'Vaibhav Arora', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast-medium', capped: false, p25Prev: 'KKR', p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BOWLERS', p25Order: 92, p25BuyTeam: 'KKR', p25BuyPrice: 1.8, p25Acq: 'AUCTION_BUY' },
  { slug: 'robin-minz', name: 'Robin Minz', nat: 'India', role: 'WICKETKEEPER', bat: 'Left-hand bat', bowl: 'None', capped: false, p25Prev: 'GT', p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BATTERS', p25Order: 93, p25BuyTeam: 'MI', p25BuyPrice: 0.65, p25Acq: 'AUCTION_BUY', p27Status: 'RELEASED', p27Team: 'MI', p27Base: 0.3 },
  { slug: 'mukesh-choudhary', name: 'Mukesh Choudhary', nat: 'India', role: 'BOWLER', bat: 'Left-hand bat', bowl: 'Left-arm medium', capped: false, p25Prev: 'CSK', p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BOWLERS', p25Order: 94, p25BuyTeam: 'CSK', p25BuyPrice: 0.3, p25Acq: 'AUCTION_BUY', p27Status: 'RETAINED', p27Team: 'CSK', p27RetPrice: 0.3 },
  { slug: 'gurjapneet-singh', name: 'Gurjapneet Singh', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Left-arm medium', capped: false, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BOWLERS', p25Order: 95, p25BuyTeam: 'CSK', p25BuyPrice: 2.2, p25Acq: 'AUCTION_BUY', p27Status: 'RETAINED', p27Team: 'CSK', p27RetPrice: 2.2 },
  { slug: 'vipraj-nigam', name: 'Vipraj Nigam', nat: 'India', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm legbreak', capped: false, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_ALLROUNDERS', p25Order: 96, p25BuyTeam: 'DC', p25BuyPrice: 0.5, p25Acq: 'AUCTION_BUY', p27Status: 'RETAINED', p27Team: 'DC', p27RetPrice: 0.5 },
  { slug: 'shreyas-gopal', name: 'Shreyas Gopal', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm legbreak', capped: false, p25Prev: 'MI', p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BOWLERS', p25Order: 97, p25BuyTeam: 'CSK', p25BuyPrice: 0.3, p25Acq: 'AUCTION_BUY', p27Status: 'RETAINED', p27Team: 'CSK', p27RetPrice: 0.3 },
  { slug: 'vijay-shankar', name: 'Vijay Shankar', nat: 'India', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm medium', capped: true, p25Prev: 'GT', p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'ACCELERATED', p25Order: 98, p25BuyTeam: 'CSK', p25BuyPrice: 1.2, p25Acq: 'AUCTION_BUY' },
  { slug: 'deepak-hooda', name: 'Deepak Hooda', nat: 'India', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'LSG', p25Status: 'AVAILABLE', p25Base: 0.75, p25Set: 'ACCELERATED', p25Order: 99, p25BuyTeam: 'CSK', p25BuyPrice: 1.7, p25Acq: 'AUCTION_BUY' },
  { slug: 'sarfaraz-khan', name: 'Sarfaraz Khan', nat: 'India', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm legbreak', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.75, p25Set: 'ACCELERATED', p25Order: 100, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD', p26Status: 'AVAILABLE', p26Base: 0.75, p26BuyTeam: 'CSK', p26BuyPrice: 0.75, p27Status: 'RETAINED', p27Team: 'CSK', p27RetPrice: 0.75 },

  // ============ 2026 & 2027 EMERGING & ACCELERATED POOL ADDITIONS ============
  { slug: 'kartik-sharma', name: 'Kartik Sharma', nat: 'India', role: 'WICKETKEEPER', bat: 'Right-hand bat', bowl: 'None', capped: false, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'ACCELERATED', p25Order: 101, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD', p26Status: 'AVAILABLE', p26Base: 0.3, p26BuyTeam: 'CSK', p26BuyPrice: 14.2, p27Status: 'RETAINED', p27Team: 'CSK', p27RetPrice: 14.2 },
  { slug: 'prashant-veer', name: 'Prashant Veer', nat: 'India', role: 'ALL_ROUNDER', bat: 'Left-hand bat', bowl: 'Slow left-arm orthodox', capped: false, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'ACCELERATED', p25Order: 102, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD', p26Status: 'AVAILABLE', p26Base: 0.3, p26BuyTeam: 'CSK', p26BuyPrice: 14.2, p27Status: 'RELEASED', p27Team: 'CSK', p27Base: 0.5 },
  { slug: 'auqib-nabi-dar', name: 'Auqib Nabi Dar', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast-medium', capped: false, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'ACCELERATED', p25Order: 103, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD', p26Status: 'AVAILABLE', p26Base: 0.3, p26BuyTeam: 'DC', p26BuyPrice: 8.4, p27Status: 'RETAINED', p27Team: 'DC', p27RetPrice: 8.4 },
  { slug: 'pathum-nissanka', name: 'Pathum Nissanka', nat: 'Sri Lanka', role: 'BATTER', bat: 'Right-hand bat', bowl: 'None', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.75, p25Set: 'ACCELERATED', p25Order: 104, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD', p26Status: 'AVAILABLE', p26Base: 0.75, p26BuyTeam: 'DC', p26BuyPrice: 4.0, p27Status: 'RELEASED', p27Team: 'DC', p27Base: 1.0 },
  { slug: 'kyle-jamieson', name: 'Kyle Jamieson', nat: 'New Zealand', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast-medium', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'ACCELERATED', p25Order: 105, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD', p26Status: 'AVAILABLE', p26Base: 2.0, p26BuyTeam: 'DC', p26BuyPrice: 2.0, p27Status: 'RETAINED', p27Team: 'DC', p27RetPrice: 2.0 },
  { slug: 'jack-edwards', name: 'Jack Edwards', nat: 'Australia', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm medium', capped: false, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.5, p25Set: 'ACCELERATED', p25Order: 106, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD', p26Status: 'AVAILABLE', p26Base: 0.5, p26BuyTeam: 'SRH', p26BuyPrice: 3.0, p27Status: 'TRADED', p27Team: 'CSK', p27RetPrice: 3.0 },
  { slug: 'akeal-hosein', name: 'Akeal Hosein', nat: 'West Indies', role: 'BOWLER', bat: 'Left-hand bat', bowl: 'Slow left-arm orthodox', capped: true, p25Prev: 'SRH', p25Status: 'AVAILABLE', p25Base: 1.5, p25Set: 'ACCELERATED', p25Order: 107, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD', p26Status: 'AVAILABLE', p26Base: 1.5, p26BuyTeam: 'CSK', p26BuyPrice: 2.0, p27Status: 'RETAINED', p27Team: 'CSK', p27RetPrice: 2.0 },
  { slug: 'matthew-short', name: 'Matthew Short', nat: 'Australia', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'PBKS', p25Status: 'AVAILABLE', p25Base: 0.75, p25Set: 'ACCELERATED', p25Order: 108, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD', p26Status: 'AVAILABLE', p26Base: 0.75, p26BuyTeam: 'CSK', p26BuyPrice: 1.5, p27Status: 'RELEASED', p27Team: 'CSK', p27Base: 1.0 },
  { slug: 'jamie-overton', name: 'Jamie Overton', nat: 'England', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 1.5, p25Set: 'ACCELERATED', p25Order: 109, p25BuyTeam: 'CSK', p25BuyPrice: 1.5, p25Acq: 'AUCTION_BUY', p27Status: 'RETAINED', p27Team: 'CSK', p27RetPrice: 1.5 },
  { slug: 'jacob-bethell', name: 'Jacob Bethell', nat: 'England', role: 'ALL_ROUNDER', bat: 'Left-hand bat', bowl: 'Slow left-arm orthodox', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 1.25, p25Set: 'ACCELERATED', p25Order: 110, p25BuyTeam: 'RCB', p25BuyPrice: 2.6, p25Acq: 'AUCTION_BUY', p27Status: 'RELEASED', p27Team: 'RCB', p27Base: 1.5 },
  { slug: 'ishant-sharma', name: 'Ishant Sharma', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast-medium', capped: true, p25Prev: 'DC', p25Status: 'AVAILABLE', p25Base: 0.75, p25Set: 'ACCELERATED', p25Order: 111, p25BuyTeam: 'GT', p25BuyPrice: 0.75, p25Acq: 'AUCTION_BUY', p27Status: 'RELEASED', p27Team: 'GT', p27Base: 0.75 },
  { slug: 'karun-nair', name: 'Karun Nair', nat: 'India', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'ACCELERATED', p25Order: 112, p25BuyTeam: 'DC', p25BuyPrice: 0.5, p25Acq: 'AUCTION_BUY', p27Status: 'RELEASED', p27Team: 'DC', p27Base: 0.5 },
  { slug: 'dewald-brevis', name: 'Dewald Brevis', nat: 'South Africa', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm legbreak', capped: true, p25Prev: 'MI', p25Status: 'AVAILABLE', p25Base: 0.75, p25Set: 'ACCELERATED', p25Order: 113, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD', p27Status: 'RETAINED', p27Team: 'CSK', p27RetPrice: 2.2 },
  { slug: 'ayush-mhatre', name: 'Ayush Mhatre', nat: 'India', role: 'BATTER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: false, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BATTERS', p25Order: 114, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD', p27Status: 'RETAINED', p27Team: 'CSK', p27RetPrice: 0.3 },
  { slug: 'romario-shepherd', name: 'Romario Shepherd', nat: 'West Indies', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm fast-medium', capped: true, p25Prev: 'MI', p25Status: 'AVAILABLE', p25Base: 1.5, p25Set: 'ACCELERATED', p25Order: 115, p25BuyTeam: 'RCB', p25BuyPrice: 1.5, p25Acq: 'AUCTION_BUY', p27Status: 'RETAINED', p27Team: 'RCB', p27RetPrice: 1.5 },
  { slug: 'nuwan-thushara', name: 'Nuwan Thushara', nat: 'Sri Lanka', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: 'MI', p25Status: 'AVAILABLE', p25Base: 0.75, p25Set: 'ACCELERATED', p25Order: 116, p25BuyTeam: 'RCB', p25BuyPrice: 1.6, p25Acq: 'AUCTION_BUY', p27Status: 'RETAINED', p27Team: 'RCB', p27RetPrice: 1.6 },
  { slug: 'swapnil-singh', name: 'Swapnil Singh', nat: 'India', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Slow left-arm orthodox', capped: false, p25Prev: 'RCB', p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_ALLROUNDERS', p25Order: 117, p25BuyTeam: 'RCB', p25BuyPrice: 0.5, p25Acq: 'RTM', p27Status: 'RELEASED', p27Team: 'RCB', p27Base: 0.3 },
  { slug: 'naveen-ul-haq', name: 'Naveen-ul-Haq', nat: 'Afghanistan', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast-medium', capped: true, p25Prev: 'LSG', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'FAST_BOWLERS_2', p25Order: 118, p25BuyTeam: null, p25BuyPrice: 0, p25Acq: 'UNSOLD' },
  { slug: 'spencer-johnson', name: 'Spencer Johnson', nat: 'Australia', role: 'BOWLER', bat: 'Left-hand bat', bowl: 'Left-arm fast', capped: true, p25Prev: 'GT', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'FAST_BOWLERS_2', p25Order: 119, p25BuyTeam: 'KKR', p25BuyPrice: 2.8, p25Acq: 'AUCTION_BUY', p27Status: 'RELEASED', p27Team: 'CSK', p27Base: 1.5 },
  { slug: 'dushmantha-chameera', name: 'Dushmantha Chameera', nat: 'Sri Lanka', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: 'KKR', p25Status: 'AVAILABLE', p25Base: 0.75, p25Set: 'ACCELERATED', p25Order: 120, p25BuyTeam: 'DC', p25BuyPrice: 0.75, p25Acq: 'AUCTION_BUY', p27Status: 'RELEASED', p27Team: 'DC', p27Base: 0.75 },

  // ============ VERIFIED IPL 2026 & 2027 MARQUEE / SHORTLISTED POOL ============
  { slug: 'ben-stokes', name: 'Ben Stokes', nat: 'England', role: 'ALL_ROUNDER', bat: 'Left-hand bat', bowl: 'Right-arm fast-medium', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'MARQUEE_1', p25Order: 121, p27Status: 'AVAILABLE', p27Base: 2.0 },
  { slug: 'shai-hope', name: 'Shai Hope', nat: 'West Indies', role: 'WICKETKEEPER', bat: 'Right-hand bat', bowl: 'None', capped: true, p25Prev: 'DC', p25Status: 'AVAILABLE', p25Base: 1.5, p25Set: 'WICKETKEEPERS_1', p25Order: 122, p27Status: 'AVAILABLE', p27Base: 2.0 },
  { slug: 'michael-bracewell', name: 'Michael Bracewell', nat: 'New Zealand', role: 'ALL_ROUNDER', bat: 'Left-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'RCB', p25Status: 'AVAILABLE', p25Base: 1.5, p25Set: 'ALLROUNDERS_2', p25Order: 123, p27Status: 'AVAILABLE', p27Base: 2.0 },
  { slug: 'wiaan-mulder', name: 'Wiaan Mulder', nat: 'South Africa', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm medium', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 1.5, p25Set: 'ALLROUNDERS_2', p25Order: 124, p27Status: 'AVAILABLE', p27Base: 2.0 },
  { slug: 'dan-lawrence', name: 'Dan Lawrence', nat: 'England', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 1.5, p25Set: 'ALLROUNDERS_2', p25Order: 125, p27Status: 'AVAILABLE', p27Base: 2.0 },
  { slug: 'bevon-jacobs', name: 'Bevon Jacobs', nat: 'New Zealand', role: 'BATTER', bat: 'Right-hand bat', bowl: 'None', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'ACCELERATED', p25Order: 126, p25BuyTeam: 'MI', p25BuyPrice: 0.3, p25Acq: 'AUCTION_BUY', p27Status: 'AVAILABLE', p27Base: 2.0 },
  { slug: 'finn-allen', name: 'Finn Allen', nat: 'New Zealand', role: 'WICKETKEEPER', bat: 'Right-hand bat', bowl: 'None', capped: true, p25Prev: 'RCB', p25Status: 'AVAILABLE', p25Base: 2.0, p25Set: 'WICKETKEEPERS_1', p25Order: 127, p26Status: 'AVAILABLE', p26Base: 2.0, p26BuyTeam: 'KKR', p26BuyPrice: 2.0, p27Status: 'RETAINED', p27Team: 'KKR', p27RetPrice: 2.0 },
  { slug: 'ben-dwarshuis', name: 'Ben Dwarshuis', nat: 'Australia', role: 'BOWLER', bat: 'Left-hand bat', bowl: 'Left-arm fast-medium', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 1.0, p25Set: 'FAST_BOWLERS_2', p25Order: 128, p26Status: 'AVAILABLE', p26Base: 1.0, p26BuyTeam: 'PBKS', p26BuyPrice: 4.4, p27Status: 'RETAINED', p27Team: 'PBKS', p27RetPrice: 4.4 },
  { slug: 'cooper-connolly', name: 'Cooper Connolly', nat: 'Australia', role: 'ALL_ROUNDER', bat: 'Left-hand bat', bowl: 'Slow left-arm orthodox', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 1.0, p25Set: 'ALLROUNDERS_2', p25Order: 129, p26Status: 'AVAILABLE', p26Base: 1.0, p26BuyTeam: 'PBKS', p26BuyPrice: 3.0, p27Status: 'RETAINED', p27Team: 'PBKS', p27RetPrice: 3.0 },
  { slug: 'mukul-choudhary', name: 'Mukul Choudhary', nat: 'India', role: 'WICKETKEEPER', bat: 'Right-hand bat', bowl: 'None', capped: false, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BATTERS', p25Order: 130, p26Status: 'AVAILABLE', p26Base: 0.3, p26BuyTeam: 'LSG', p26BuyPrice: 2.6, p27Status: 'RETAINED', p27Team: 'LSG', p27RetPrice: 2.6 },
  { slug: 'akshat-raghuwanshi', name: 'Akshat Raghuwanshi', nat: 'India', role: 'BATTER', bat: 'Right-hand bat', bowl: 'None', capped: false, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BATTERS', p25Order: 131, p26Status: 'AVAILABLE', p26Base: 0.3, p26BuyTeam: 'LSG', p26BuyPrice: 2.2, p27Status: 'RETAINED', p27Team: 'LSG', p27RetPrice: 2.2 },
  { slug: 'tejasvi-singh', name: 'Tejasvi Singh', nat: 'India', role: 'BATTER', bat: 'Right-hand bat', bowl: 'None', capped: false, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BATTERS', p25Order: 132, p26Status: 'AVAILABLE', p26Base: 0.3, p26BuyTeam: 'KKR', p26BuyPrice: 3.0, p27Status: 'RELEASED', p27Team: 'KKR', p27Base: 0.5 },
  { slug: 'priyansh-arya', name: 'Priyansh Arya', nat: 'India', role: 'BATTER', bat: 'Left-hand bat', bowl: 'None', capped: false, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BATTERS', p25Order: 133, p25BuyTeam: 'PBKS', p25BuyPrice: 3.8, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'PBKS', p26RetPrice: 3.8, p27Status: 'RETAINED', p27Team: 'PBKS', p27RetPrice: 3.8 },
  { slug: 'digvesh-rathi', name: 'Digvesh Rathi', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm legbreak', capped: false, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BOWLERS', p25Order: 134, p25BuyTeam: 'LSG', p25BuyPrice: 0.3, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'LSG', p26RetPrice: 0.3, p27Status: 'RETAINED', p27Team: 'LSG', p27RetPrice: 0.3 },
  { slug: 'aniket-verma', name: 'Aniket Verma', nat: 'India', role: 'BATTER', bat: 'Right-hand bat', bowl: 'None', capped: false, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BATTERS', p25Order: 135, p25BuyTeam: 'SRH', p25BuyPrice: 0.3, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'SRH', p26RetPrice: 0.3, p27Status: 'RETAINED', p27Team: 'SRH', p27RetPrice: 0.3 },
  { slug: 'nandre-burger', name: 'Nandre Burger', nat: 'South Africa', role: 'BOWLER', bat: 'Left-hand bat', bowl: 'Left-arm fast', capped: true, p25Prev: 'RR', p25Status: 'AVAILABLE', p25Base: 1.25, p25Set: 'FAST_BOWLERS_2', p25Order: 136, p27Status: 'RETAINED', p27Team: 'RR', p27RetPrice: 3.5 },
  { slug: 'donovan-ferreira', name: 'Donovan Ferreira', nat: 'South Africa', role: 'WICKETKEEPER', bat: 'Right-hand bat', bowl: 'Right-arm offbreak', capped: true, p25Prev: 'RR', p25Status: 'AVAILABLE', p25Base: 0.75, p25Set: 'ACCELERATED', p25Order: 137, p25BuyTeam: 'DC', p25BuyPrice: 0.75, p25Acq: 'AUCTION_BUY', p27Status: 'RETAINED', p27Team: 'RR', p27RetPrice: 1.0 },
  { slug: 'sherfane-rutherford', name: 'Sherfane Rutherford', nat: 'West Indies', role: 'BATTER', bat: 'Left-hand bat', bowl: 'Right-arm fast-medium', capped: true, p25Prev: 'KKR', p25Status: 'AVAILABLE', p25Base: 1.5, p25Set: 'BATTERS_2', p25Order: 138, p25BuyTeam: 'GT', p25BuyPrice: 2.6, p25Acq: 'AUCTION_BUY', p27Status: 'RETAINED', p27Team: 'MI', p27RetPrice: 2.6 },
  { slug: 'tim-seifert', name: 'Tim Seifert', nat: 'New Zealand', role: 'WICKETKEEPER', bat: 'Right-hand bat', bowl: 'None', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 1.0, p25Set: 'WICKETKEEPERS_1', p25Order: 139, p27Status: 'RETAINED', p27Team: 'KKR', p27RetPrice: 1.5 },
  { slug: 'jacob-duffy', name: 'Jacob Duffy', nat: 'New Zealand', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast-medium', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 1.0, p25Set: 'FAST_BOWLERS_2', p25Order: 140, p27Status: 'RETAINED', p27Team: 'RCB', p27RetPrice: 1.5 },
  { slug: 'gerald-coetzee', name: 'Gerald Coetzee', nat: 'South Africa', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: 'MI', p25Status: 'AVAILABLE', p25Base: 1.25, p25Set: 'FAST_BOWLERS_2', p25Order: 141, p25BuyTeam: 'GT', p25BuyPrice: 2.4, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'SRH', p26RetPrice: 2.4, p27Status: 'RELEASED', p27Team: 'SRH', p27Base: 2.0 },
  { slug: 'jaydev-unadkat', name: 'Jaydev Unadkat', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Left-arm fast-medium', capped: true, p25Prev: 'SRH', p25Status: 'AVAILABLE', p25Base: 1.0, p25Set: 'FAST_BOWLERS_2', p25Order: 142, p25BuyTeam: 'SRH', p25BuyPrice: 1.0, p25Acq: 'AUCTION_BUY', p27Status: 'RELEASED', p27Team: 'SRH', p27Base: 1.0 },
  { slug: 'ashwani-kumar', name: 'Ashwani Kumar', nat: 'India', role: 'BOWLER', bat: 'Left-hand bat', bowl: 'Left-arm fast-medium', capped: false, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BOWLERS', p25Order: 143, p25BuyTeam: 'MI', p25BuyPrice: 0.3, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'MI', p26RetPrice: 0.3, p27Status: 'RETAINED', p27Team: 'MI', p27RetPrice: 0.3 },
  { slug: 'mangesh-yadav', name: 'Mangesh Yadav', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast-medium', capped: false, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BOWLERS', p25Order: 144, p26Status: 'AVAILABLE', p26Base: 0.3, p26BuyTeam: 'RCB', p26BuyPrice: 5.2, p27Status: 'RELEASED', p27Team: 'RCB', p27Base: 0.5 },
  { slug: 'anukul-roy', name: 'Anukul Roy', nat: 'India', role: 'ALL_ROUNDER', bat: 'Left-hand bat', bowl: 'Slow left-arm orthodox', capped: false, p25Prev: 'KKR', p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_ALLROUNDERS', p25Order: 145, p25BuyTeam: 'KKR', p25BuyPrice: 0.4, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'KKR', p26RetPrice: 0.4, p27Status: 'RETAINED', p27Team: 'KKR', p27RetPrice: 0.4 },
  { slug: 'umran-malik', name: 'Umran Malik', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: 'SRH', p25Status: 'AVAILABLE', p25Base: 0.75, p25Set: 'FAST_BOWLERS_2', p25Order: 146, p25BuyTeam: 'KKR', p25BuyPrice: 0.75, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'KKR', p26RetPrice: 0.75, p27Status: 'RELEASED', p27Team: 'KKR', p27Base: 0.75 },
  { slug: 'blessing-muzarabani', name: 'Blessing Muzarabani', nat: 'Zimbabwe', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.75, p25Set: 'FAST_BOWLERS_2', p25Order: 147, p26Status: 'AVAILABLE', p26Base: 0.75, p26BuyTeam: 'KKR', p26BuyPrice: 0.75, p27Status: 'RELEASED', p27Team: 'KKR', p27Base: 0.75 },
  { slug: 'navdeep-saini', name: 'Navdeep Saini', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: 'RR', p25Status: 'AVAILABLE', p25Base: 0.75, p25Set: 'FAST_BOWLERS_2', p25Order: 148, p26Status: 'AVAILABLE', p26Base: 0.75, p26BuyTeam: 'KKR', p26BuyPrice: 0.75, p27Status: 'RELEASED', p27Team: 'KKR', p27Base: 0.75 },
  { slug: 'kartik-tyagi', name: 'Kartik Tyagi', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: false, p25Prev: 'GT', p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BOWLERS', p25Order: 149, p27Status: 'RETAINED', p27Team: 'KKR', p27RetPrice: 0.5 },
  { slug: 'eshan-malinga', name: 'Eshan Malinga', nat: 'Sri Lanka', role: 'BOWLER', bat: 'Left-hand bat', bowl: 'Right-arm fast-medium', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.5, p25Set: 'ACCELERATED', p25Order: 150, p25BuyTeam: 'SRH', p25BuyPrice: 1.2, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'SRH', p26RetPrice: 1.2, p27Status: 'RETAINED', p27Team: 'SRH', p27RetPrice: 1.2 },
  { slug: 'harsh-dubey', name: 'Harsh Dubey', nat: 'India', role: 'ALL_ROUNDER', bat: 'Left-hand bat', bowl: 'Slow left-arm orthodox', capped: false, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_ALLROUNDERS', p25Order: 151, p26Status: 'RETAINED', p26Team: 'SRH', p26RetPrice: 0.3, p27Status: 'RETAINED', p27Team: 'SRH', p27RetPrice: 0.3 },
  { slug: 'raj-angad-bawa', name: 'Raj Angad Bawa', nat: 'India', role: 'ALL_ROUNDER', bat: 'Left-hand bat', bowl: 'Right-arm medium', capped: false, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_ALLROUNDERS', p25Order: 152, p25BuyTeam: 'MI', p25BuyPrice: 0.3, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'MI', p26RetPrice: 0.3, p27Status: 'RETAINED', p27Team: 'MI', p27RetPrice: 0.3 },
  { slug: 'corbin-bosch', name: 'Corbin Bosch', nat: 'South Africa', role: 'ALL_ROUNDER', bat: 'Right-hand bat', bowl: 'Right-arm fast-medium', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.75, p25Set: 'ACCELERATED', p25Order: 153, p26Status: 'RETAINED', p26Team: 'MI', p26RetPrice: 0.75, p27Status: 'RETAINED', p27Team: 'MI', p27RetPrice: 0.75 },
  { slug: 'jordan-cox', name: 'Jordan Cox', nat: 'England', role: 'WICKETKEEPER', bat: 'Right-hand bat', bowl: 'None', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.75, p25Set: 'WICKETKEEPERS_1', p25Order: 154, p27Status: 'RETAINED', p27Team: 'RCB', p27RetPrice: 1.0 },
  { slug: 'richard-gleeson', name: 'Richard Gleeson', nat: 'England', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: 'CSK', p25Status: 'AVAILABLE', p25Base: 0.75, p25Set: 'FAST_BOWLERS_2', p25Order: 155, p27Status: 'RELEASED', p27Team: 'RCB', p27Base: 0.75 },
  { slug: 'kwena-maphaka', name: 'Kwena Maphaka', nat: 'South Africa', role: 'BOWLER', bat: 'Left-hand bat', bowl: 'Left-arm fast', capped: true, p25Prev: 'MI', p25Status: 'AVAILABLE', p25Base: 0.75, p25Set: 'FAST_BOWLERS_2', p25Order: 156, p25BuyTeam: 'RR', p25BuyPrice: 1.5, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'RR', p26RetPrice: 1.5, p27Status: 'RELEASED', p27Team: 'RR', p27Base: 1.0 },
  { slug: 'adam-milne', name: 'Adam Milne', nat: 'New Zealand', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 1.5, p25Set: 'FAST_BOWLERS_2', p25Order: 157, p26Status: 'AVAILABLE', p26Base: 1.5, p26BuyTeam: 'RR', p26BuyPrice: 2.4, p27Status: 'RELEASED', p27Team: 'RR', p27Base: 1.5 },
  { slug: 'shubham-dubey', name: 'Shubham Dubey', nat: 'India', role: 'BATTER', bat: 'Left-hand bat', bowl: 'None', capped: false, p25Prev: 'RR', p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BATTERS', p25Order: 158, p25BuyTeam: 'RR', p25BuyPrice: 0.8, p25Acq: 'AUCTION_BUY', p26Status: 'RETAINED', p26Team: 'RR', p26RetPrice: 0.8, p27Status: 'RETAINED', p27Team: 'RR', p27RetPrice: 0.8 },
  { slug: 'vignesh-puthur', name: 'Vignesh Puthur', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Left-arm wrist spin', capped: false, p25Prev: null, p25Status: 'AVAILABLE', p25Base: 0.3, p25Set: 'UNCAPPED_BOWLERS', p25Order: 159, p25BuyTeam: 'MI', p25BuyPrice: 0.3, p25Acq: 'AUCTION_BUY', p27Status: 'RELEASED', p27Team: 'RR', p27Base: 0.3 },
  { slug: 'kuldeep-sen', name: 'Kuldeep Sen', nat: 'India', role: 'BOWLER', bat: 'Right-hand bat', bowl: 'Right-arm fast', capped: true, p25Prev: 'RR', p25Status: 'AVAILABLE', p25Base: 0.75, p25Set: 'FAST_BOWLERS_2', p25Order: 160, p25BuyTeam: 'PBKS', p25BuyPrice: 0.8, p25Acq: 'AUCTION_BUY', p27Status: 'RELEASED', p27Team: 'RR', p27Base: 0.75 },
];

function buildPlayerSeed(raw: SimplePlayerInput): PlayerSeed {
  const isOverseas = raw.nat !== 'India';
  const seasons: PlayerSeed['seasons'] = {};
  const history: PlayerSeed['history'] = [];

  // 2025 Season Pool
  seasons[2025] = {
    previousFranchise: raw.p25Prev ?? null,
    currentFranchise: raw.p25Status === 'RETAINED' ? (raw.p25Prev ?? null) : null,
    preAuctionStatus: raw.p25Status,
    retentionPriceCr: raw.p25RetPrice ?? null,
    basePriceCr: raw.p25Base,
    auctionSet: raw.p25Set,
    setOrder: raw.p25Order,
    isCapped: raw.capped,
  };

  if (raw.p25Acq) {
    history.push({
      seasonYear: 2025,
      franchiseCode: raw.p25BuyTeam ?? null,
      previousFranchiseCode: raw.p25Prev ?? null,
      acquisitionType: raw.p25Acq,
      basePriceCr: raw.p25Base,
      finalPriceCr: raw.p25BuyPrice ?? 0,
      isCapped: raw.capped,
      auctionSet: raw.p25Set,
    });
  }

  // 2026 Season Pool (Mini Auction)
  const team26 = raw.p26Team ?? raw.p25BuyTeam ?? null;
  const status26: 'AVAILABLE' | 'RETAINED' | 'RELEASED' =
    raw.p26Status ?? (raw.p25BuyTeam ? 'RETAINED' : 'AVAILABLE');
  seasons[2026] = {
    previousFranchise: team26,
    currentFranchise: status26 === 'RETAINED' ? team26 : null,
    preAuctionStatus: status26,
    retentionPriceCr: status26 === 'RETAINED' ? (raw.p26RetPrice ?? raw.p25BuyPrice ?? null) : null,
    basePriceCr: raw.p26Base ?? raw.p25Base,
    auctionSet: raw.p25Set === 'RETENTION_POOL' ? 'MARQUEE_1' : raw.p25Set,
    setOrder: raw.p25Order,
    isCapped: raw.capped,
  };

  if (raw.p26BuyTeam) {
    history.push({
      seasonYear: 2026,
      franchiseCode: raw.p26BuyTeam,
      previousFranchiseCode: team26,
      acquisitionType: 'AUCTION_BUY',
      basePriceCr: raw.p26Base ?? raw.p25Base,
      finalPriceCr: raw.p26BuyPrice ?? raw.p26Base ?? raw.p25Base,
      isCapped: raw.capped,
      auctionSet: raw.p25Set,
    });
  }

  // 2027 Season Pool (Mini Auction - Dec 16, 2026 Goa)
  if (raw.slug !== 'ms-dhoni' && raw.slug !== 'ajinkya-rahane') {
    const team27 = raw.p27Team ?? raw.p26BuyTeam ?? (status26 === 'RETAINED' ? team26 : null);
    const status27: 'AVAILABLE' | 'RETAINED' | 'RELEASED' | 'TRADED' =
      raw.p27Status ?? (team27 && status26 !== 'RELEASED' ? 'RETAINED' : 'AVAILABLE');
    const ret27Price =
      raw.p27RetPrice ?? raw.p26BuyPrice ?? raw.p26RetPrice ?? raw.p25BuyPrice ?? null;

    seasons[2027] = {
      previousFranchise: team27,
      currentFranchise: status27 === 'RETAINED' || status27 === 'TRADED' ? team27 : null,
      preAuctionStatus: status27,
      retentionPriceCr: status27 === 'RETAINED' || status27 === 'TRADED' ? ret27Price : null,
      basePriceCr: raw.p27Base ?? raw.p26Base ?? raw.p25Base,
      auctionSet: raw.p25Set === 'RETENTION_POOL' ? 'MARQUEE_1' : raw.p25Set,
      setOrder: raw.p25Order,
      isCapped: raw.capped,
    };
  }

  // 2024 & 2022 Pools (for historical/classic season simulations)
  seasons[2024] = {
    previousFranchise: raw.p25Prev ?? null,
    currentFranchise: null,
    preAuctionStatus: 'AVAILABLE',
    retentionPriceCr: null,
    basePriceCr: raw.p25Base === 0.3 ? 0.2 : raw.p25Base,
    auctionSet: raw.p25Set === 'RETENTION_POOL' ? 'MARQUEE_1' : raw.p25Set,
    setOrder: raw.p25Order,
    isCapped: raw.capped,
  };

  seasons[2022] = {
    previousFranchise: raw.p25Prev ?? null,
    currentFranchise: null,
    preAuctionStatus: 'AVAILABLE',
    retentionPriceCr: null,
    basePriceCr: raw.p25Base === 0.3 ? 0.2 : raw.p25Base,
    auctionSet: raw.p25Set === 'RETENTION_POOL' ? 'MARQUEE_1' : raw.p25Set,
    setOrder: raw.p25Order,
    isCapped: raw.capped,
  };

  return {
    slug: raw.slug,
    name: raw.name,
    nationality: raw.nat,
    isOverseas,
    playingRole: raw.role,
    battingStyle: raw.bat,
    bowlingStyle: raw.bowl,
    isCapped: raw.capped,
    seasons,
    history,
  };
}

export const VERIFIED_PLAYERS: PlayerSeed[] = RAW_PLAYERS.map(buildPlayerSeed);
