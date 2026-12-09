export interface BidIncrementSlab {
  upToCr: number | null;
  incrementCr: number;
}

export interface RetentionSlabsConfig {
  mode: 'FIXED_2025_SLABS' | 'TIERED_2022_SLABS' | 'ACTUAL_CONTRACT';
  cappedSlabsCr: number[];
  uncappedSlabCr: number;
  tiered2022?: Record<number, number[]>;
}

export interface RoomConfig {
  auctionType: 'MEGA' | 'MINI' | 'CUSTOM';
  seasonYear: number;
  rulesMode: 'OFFICIAL' | 'CUSTOM';
  basePurseCr: number;
  minSquadSize: number;
  maxSquadSize: number;
  maxOverseas: number;
  maxRetentions: number;
  maxCappedRetentions: number | null;
  maxUncappedRetentions: number | null;
  maxOverseasRetentions: number | null;
  retentionSlabs: RetentionSlabsConfig;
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

export interface FranchiseStateForValidation {
  franchiseCode: string;
  remainingPurseCr: number;
  squadCount: number;
  overseasCount: number;
}

export function toLakhs(cr: number | string): number {
  return Math.round(Number(cr) * 100);
}

export function toCrores(lakhs: number): number {
  return Number((lakhs / 100).toFixed(2));
}

export function formatCr(cr: number | string): string {
  const n = Number(cr);
  if (n < 1 && n > 0) {
    return `₹${Math.round(n * 100)}L`;
  }
  return `₹${n.toFixed(2)} Cr`;
}

export function getMinBasePriceLakhs(config: RoomConfig): number {
  const tiers = config.basePriceTiersCr?.length ? config.basePriceTiersCr : [0.3];
  return toLakhs(Math.min(...tiers));
}

export function getIncrementLakhs(currentBidLakhs: number, slabs: BidIncrementSlab[]): number {
  const sorted = [...slabs].sort((a, b) => {
    if (a.upToCr === null) return 1;
    if (b.upToCr === null) return -1;
    return a.upToCr - b.upToCr;
  });
  for (const slab of sorted) {
    if (slab.upToCr === null || currentBidLakhs < toLakhs(slab.upToCr)) {
      return toLakhs(slab.incrementCr);
    }
  }
  return 25; // fallback 25L
}

export function calculateMaxAllowedBidLakhs(
  franchise: FranchiseStateForValidation,
  config: RoomConfig
): { maxBidLakhs: number; reservedLakhs: number; remainingMandatorySlots: number } {
  const remainingPurseLakhs = toLakhs(franchise.remainingPurseCr);
  const minBaseLakhs = getMinBasePriceLakhs(config);
  const slotsAfterThisBuy = franchise.squadCount + 1;
  const remainingMandatorySlots = Math.max(0, config.minSquadSize - slotsAfterThisBuy);
  const reservedLakhs = remainingMandatorySlots * minBaseLakhs;
  const maxBidLakhs = Math.max(0, remainingPurseLakhs - reservedLakhs);
  return { maxBidLakhs, reservedLakhs, remainingMandatorySlots };
}

export function validateBidForFranchise(params: {
  franchise: FranchiseStateForValidation;
  playerIsOverseas: boolean;
  bidAmountCr: number;
  currentBidCr: number;
  highestBidderCode: string | null;
  basePriceCr: number;
  config: RoomConfig;
  allowCustomAmount?: boolean;
}): { ok: boolean; error?: string; expectedBidCr: number; maxAllowedBidCr: number } {
  const {
    franchise,
    playerIsOverseas,
    bidAmountCr,
    currentBidCr,
    highestBidderCode,
    basePriceCr,
    config,
    allowCustomAmount = false,
  } = params;

  const bidLakhs = toLakhs(bidAmountCr);
  const currentLakhs = toLakhs(currentBidCr);
  const baseLakhs = toLakhs(basePriceCr);

  const expectedLakhs =
    highestBidderCode === null
      ? baseLakhs
      : currentLakhs + getIncrementLakhs(currentLakhs, config.bidIncrements);
  const expectedBidCr = toCrores(expectedLakhs);

  const { maxBidLakhs, reservedLakhs, remainingMandatorySlots } = calculateMaxAllowedBidLakhs(
    franchise,
    config
  );
  const maxAllowedBidCr = toCrores(maxBidLakhs);

  if (highestBidderCode === franchise.franchiseCode) {
    return {
      ok: false,
      error: `${franchise.franchiseCode} already holds the highest bid.`,
      expectedBidCr,
      maxAllowedBidCr,
    };
  }

  if (franchise.squadCount >= config.maxSquadSize) {
    return {
      ok: false,
      error: `${franchise.franchiseCode} squad is full (${config.maxSquadSize}/${config.maxSquadSize}).`,
      expectedBidCr,
      maxAllowedBidCr,
    };
  }

  if (playerIsOverseas && franchise.overseasCount >= config.maxOverseas) {
    return {
      ok: false,
      error: `${franchise.franchiseCode} has reached the overseas player limit (${config.maxOverseas}/${config.maxOverseas}).`,
      expectedBidCr,
      maxAllowedBidCr,
    };
  }

  if (!allowCustomAmount && bidLakhs !== expectedLakhs) {
    return {
      ok: false,
      error: `Invalid bid increment. Next valid bid is ${formatCr(expectedBidCr)}.`,
      expectedBidCr,
      maxAllowedBidCr,
    };
  }

  if (allowCustomAmount && bidLakhs < expectedLakhs) {
    return {
      ok: false,
      error: `Bid must be at least ${formatCr(expectedBidCr)}.`,
      expectedBidCr,
      maxAllowedBidCr,
    };
  }

  if (bidLakhs > toLakhs(franchise.remainingPurseCr)) {
    return {
      ok: false,
      error: `Insufficient purse (${formatCr(franchise.remainingPurseCr)} remaining).`,
      expectedBidCr,
      maxAllowedBidCr,
    };
  }

  if (bidLakhs > maxBidLakhs) {
    return {
      ok: false,
      error: `Exceeds max legal bid ${formatCr(maxAllowedBidCr)} — must reserve ${formatCr(
        toCrores(reservedLakhs)
      )} for ${remainingMandatorySlots} remaining minimum squad slot(s).`,
      expectedBidCr,
      maxAllowedBidCr,
    };
  }

  return { ok: true, expectedBidCr, maxAllowedBidCr };
}

export function computeRetentionDeductions(
  retentions: Array<{
    playerId: string;
    isCapped: boolean;
    isOverseas: boolean;
    requestedSalaryCr?: number | null;
  }>,
  config: RoomConfig,
  effectivePurseCr?: number
): {
  ok: boolean;
  error?: string;
  items: Array<{ playerId: string; slotNumber: number; deductionCr: number; actualSalaryCr: number }>;
  totalDeductionCr: number;
  rtmCardsAwarded: number;
} {
  if (retentions.length > config.maxRetentions) {
    return {
      ok: false,
      error: `Cannot retain more than ${config.maxRetentions} players under selected rules.`,
      items: [],
      totalDeductionCr: 0,
      rtmCardsAwarded: 0,
    };
  }

  const cappedCount = retentions.filter((r) => r.isCapped).length;
  const uncappedCount = retentions.filter((r) => !r.isCapped).length;
  const overseasCount = retentions.filter((r) => r.isOverseas).length;

  if (config.maxCappedRetentions !== null && cappedCount > config.maxCappedRetentions) {
    return {
      ok: false,
      error: `Maximum ${config.maxCappedRetentions} capped player retentions allowed (selected ${cappedCount}).`,
      items: [],
      totalDeductionCr: 0,
      rtmCardsAwarded: 0,
    };
  }

  if (config.maxUncappedRetentions !== null && uncappedCount > config.maxUncappedRetentions) {
    return {
      ok: false,
      error: `Maximum ${config.maxUncappedRetentions} uncapped player retentions allowed (selected ${uncappedCount}).`,
      items: [],
      totalDeductionCr: 0,
      rtmCardsAwarded: 0,
    };
  }

  if (config.maxOverseasRetentions !== null && overseasCount > config.maxOverseasRetentions) {
    return {
      ok: false,
      error: `Maximum ${config.maxOverseasRetentions} overseas retentions allowed (selected ${overseasCount}).`,
      items: [],
      totalDeductionCr: 0,
      rtmCardsAwarded: 0,
    };
  }

  const slabs = config.retentionSlabs;
  let cappedIdx = 0;
  let cappedSlabLakhs = 0;
  let cappedSalaryLakhs = 0;
  let uncappedSlabLakhs = 0;
  let uncappedSalaryLakhs = 0;
  const items: Array<{ playerId: string; slotNumber: number; deductionCr: number; actualSalaryCr: number }> = [];

  for (let i = 0; i < retentions.length; i++) {
    const r = retentions[i];
    let slabCr = 0;

    if (slabs.mode === 'FIXED_2025_SLABS') {
      if (r.isCapped) {
        slabCr = slabs.cappedSlabsCr[cappedIdx] ?? 14;
        cappedIdx++;
      } else {
        slabCr = slabs.uncappedSlabCr;
      }
    } else if (slabs.mode === 'TIERED_2022_SLABS') {
      if (!r.isCapped) {
        slabCr = slabs.uncappedSlabCr;
      } else {
        const tier = slabs.tiered2022?.[cappedCount] ?? slabs.cappedSlabsCr;
        slabCr = tier[cappedIdx] ?? 6;
        cappedIdx++;
      }
    } else {
      // ACTUAL_CONTRACT (Mini auction)
      slabCr = r.requestedSalaryCr ?? 1.0;
    }

    const actualSalaryCr = r.requestedSalaryCr ?? slabCr;

    if (r.isCapped) {
      cappedSlabLakhs += toLakhs(slabCr);
      cappedSalaryLakhs += toLakhs(actualSalaryCr);
    } else {
      uncappedSlabLakhs += toLakhs(slabCr);
      uncappedSalaryLakhs += toLakhs(actualSalaryCr);
    }

    items.push({
      playerId: r.playerId,
      slotNumber: i + 1,
      deductionCr: Number(actualSalaryCr.toFixed(2)),
      actualSalaryCr: Number(actualSalaryCr.toFixed(2)),
    });
  }

  // Official BCCI aggregate slab deduction: higher of official slab total or actual salary total
  const totalLakhs =
    slabs.mode === 'ACTUAL_CONTRACT'
      ? cappedSalaryLakhs + uncappedSalaryLakhs
      : Math.max(cappedSlabLakhs, cappedSalaryLakhs) +
        Math.max(uncappedSlabLakhs, uncappedSalaryLakhs);
  const totalDeductionCr = toCrores(totalLakhs);
  const purseToCheck = effectivePurseCr ?? config.basePurseCr;
  const minBudgetNeededLakhs =
    Math.max(0, config.minSquadSize - retentions.length) * getMinBasePriceLakhs(config);
  if (toLakhs(purseToCheck) - totalLakhs < minBudgetNeededLakhs) {
    return {
      ok: false,
      error: `Retentions cost ₹${totalDeductionCr.toFixed(
        2
      )} Cr, leaving insufficient purse for ${Math.max(
        0,
        config.minSquadSize - retentions.length
      )} remaining mandatory squad slots.`,
      items: [],
      totalDeductionCr: 0,
      rtmCardsAwarded: 0,
    };
  }

  const rtmCardsAwarded = config.rtmEnabled
    ? Math.max(0, config.rtmMaxCombinedWithRetentions - retentions.length)
    : 0;

  return {
    ok: true,
    items,
    totalDeductionCr,
    rtmCardsAwarded,
  };
}
