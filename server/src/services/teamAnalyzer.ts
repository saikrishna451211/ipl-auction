export interface RosterPlayerForAnalysis {
  playerId: string;
  name: string;
  nationality: string;
  isOverseas: boolean;
  playingRole: 'BATTER' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKETKEEPER';
  isCapped: boolean;
  priceCr: number;
  acquisitionMethod: string;
  statsJson?: {
    t20?: {
      matches?: string;
      runs?: string;
      batAvg?: string;
      wickets?: string;
      bowlAvg?: string;
      hundredsFifties?: string;
    };
    t20i?: {
      matches?: string;
      runs?: string;
      batAvg?: string;
      wickets?: string;
      bowlAvg?: string;
      hundredsFifties?: string;
    };
  };
}

function parseNum(val?: string): number {
  if (!val) return 0;
  const cleaned = val.replace(/,/g, '').replace(/[^0-9.]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

export function computePlayerRating(p: RosterPlayerForAnalysis): number {
  const s = p.statsJson?.t20 || p.statsJson?.t20i;
  let score = p.isCapped ? 68 : 58;

  // Market / retention value signal
  if (p.priceCr >= 15) score += 14;
  else if (p.priceCr >= 10) score += 11;
  else if (p.priceCr >= 5) score += 8;
  else if (p.priceCr >= 2) score += 5;
  else if (p.priceCr >= 0.75) score += 2;

  if (s) {
    const matches = parseNum(s.matches);
    const runs = parseNum(s.runs);
    const batAvg = parseNum(s.batAvg);
    const wickets = parseNum(s.wickets);
    const bowlAvg = parseNum(s.bowlAvg);

    if (matches >= 80) score += 5;
    else if (matches >= 30) score += 3;
    else if (matches >= 10) score += 1.5;

    if (p.playingRole === 'BATTER' || p.playingRole === 'WICKETKEEPER') {
      if (batAvg >= 35) score += 7;
      else if (batAvg >= 26) score += 4.5;
      else if (batAvg >= 18) score += 2;
      if (runs >= 2000) score += 5;
      else if (runs >= 600) score += 2.5;
    } else if (p.playingRole === 'BOWLER') {
      if (wickets >= 80) score += 7;
      else if (wickets >= 30) score += 4.5;
      else if (wickets >= 10) score += 2;
      if (bowlAvg > 0 && bowlAvg <= 22) score += 6;
      else if (bowlAvg > 0 && bowlAvg <= 28) score += 3.5;
    } else {
      // ALL_ROUNDER
      if (runs >= 1000) score += 4;
      if (wickets >= 40) score += 4;
      if (batAvg >= 24) score += 3;
      if (bowlAvg > 0 && bowlAvg <= 28) score += 3;
    }
  } else {
    // Fallback purely from verified price & capped status when career stat box unavailable
    if (p.priceCr >= 8) score += 6;
  }

  return Math.max(45, Math.min(98, Number(score.toFixed(1))));
}

export function pickOptimalPlayingXi(
  roster: RosterPlayerForAnalysis[],
  maxOverseasInXi = 4
): {
  playerIds: string[];
  captainPlayerId: string | null;
  ratedPlayers: Array<RosterPlayerForAnalysis & { rating: number }>;
} {
  const rated = roster
    .map((p) => ({ ...p, rating: computePlayerRating(p) }))
    .sort((a, b) => b.rating - a.rating || b.priceCr - a.priceCr);

  const selected: typeof rated = [];
  const used = new Set<string>();
  let osCount = 0;

  const canAdd = (p: (typeof rated)[0]) => {
    if (used.has(p.playerId)) return false;
    if (selected.length >= 11) return false;
    if (p.isOverseas && osCount >= maxOverseasInXi) return false;
    return true;
  };

  const addPlayer = (p: (typeof rated)[0]) => {
    used.add(p.playerId);
    selected.push(p);
    if (p.isOverseas) osCount++;
  };

  const pickByRole = (role: RosterPlayerForAnalysis['playingRole'], count: number) => {
    let picked = 0;
    for (const p of rated) {
      if (picked >= count) break;
      if (p.playingRole === role && canAdd(p)) {
        addPlayer(p);
        picked++;
      }
    }
  };

  // Balanced T20 XI core: 1 WK, 3 Batters, 2 All-Rounders, 3 Bowlers
  pickByRole('WICKETKEEPER', 1);
  pickByRole('BATTER', 3);
  pickByRole('ALL_ROUNDER', 2);
  pickByRole('BOWLER', 3);

  // Fill remaining slots up to 11 with highest-rated available players (respecting <=4 overseas)
  for (const p of rated) {
    if (selected.length >= 11) break;
    if (canAdd(p)) addPlayer(p);
  }

  // If still < 11 because of strict overseas cap (only happens if squad has >7 overseas and <7 Indians), relax only if needed? No, strictly obey <= 4 overseas in IPL XI!
  const captain = selected.find((p) => !p.isOverseas) || selected[0] || null;

  return {
    playerIds: selected.map((p) => p.playerId),
    captainPlayerId: captain?.playerId || null,
    ratedPlayers: rated,
  };
}

export interface FranchiseAnalysisResult {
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

export function analyzeAllFranchises(params: {
  franchises: Array<{ franchise_code: string; squad_count: number; overseas_count: number }>;
  rosterByFranchise: Map<string, RosterPlayerForAnalysis[]>;
  savedXiByFranchise: Map<string, { playerIds: string[]; captainPlayerId: string | null; mode: 'MANUAL' | 'AI' }>;
  minSquadSize: number;
  maxSquadSize: number;
}): FranchiseAnalysisResult[] {
  const results: FranchiseAnalysisResult[] = [];

  for (const f of params.franchises) {
    const roster = params.rosterByFranchise.get(f.franchise_code) || [];
    const ratedRoster = roster.map((p) => ({ ...p, rating: computePlayerRating(p) }));
    const playerRatings: Record<string, number> = {};
    for (const r of ratedRoster) playerRatings[r.playerId] = r.rating;

    const effectiveCount = Math.max(f.squad_count, ratedRoster.length);
    const battersCount = ratedRoster.filter((p) => p.playingRole === 'BATTER').length;
    const wkCount = ratedRoster.filter((p) => p.playingRole === 'WICKETKEEPER').length;
    const allRoundersCount = ratedRoster.filter((p) => p.playingRole === 'ALL_ROUNDER').length;
    const bowlersCount = ratedRoster.filter((p) => p.playingRole === 'BOWLER').length;

    // 1. Whole Squad Rating (out of 100)
    const avgSquad =
      ratedRoster.length > 0
        ? ratedRoster.reduce((acc, p) => acc + p.rating, 0) / ratedRoster.length
        : 0;
    const completenessRatio = Math.min(1, effectiveCount / Math.max(1, params.minSquadSize));
    const completenessScore = Number((completenessRatio * 20).toFixed(1));

    let roleCoverage = 0;
    if (wkCount >= 2) roleCoverage += 4;
    else if (wkCount >= 1) roleCoverage += 2.5;
    if (battersCount >= 5) roleCoverage += 4;
    else if (battersCount >= 3) roleCoverage += 2.5;
    if (allRoundersCount >= 4) roleCoverage += 3.5;
    else if (allRoundersCount >= 2) roleCoverage += 2;
    if (bowlersCount >= 5) roleCoverage += 3.5;
    else if (bowlersCount >= 3) roleCoverage += 2;
    const balanceScore = Number(roleCoverage.toFixed(1));

    const squadRating =
      ratedRoster.length === 0
        ? 0
        : Math.min(
            100,
            Number((avgSquad * 0.65 + completenessScore + balanceScore).toFixed(1))
          );

    // 2. Playing XI Rating (out of 100)
    const savedXi = params.savedXiByFranchise.get(f.franchise_code);
    let xiMode: 'MANUAL' | 'AI' | 'AUTO_PREVIEW' = 'AUTO_PREVIEW';
    let selectedXiIds: string[] = [];
    let captainPlayerId: string | null = null;

    if (savedXi && savedXi.playerIds.length > 0) {
      xiMode = savedXi.mode;
      selectedXiIds = savedXi.playerIds;
      captainPlayerId = savedXi.captainPlayerId;
    } else if (ratedRoster.length > 0) {
      const optimal = pickOptimalPlayingXi(roster, 4);
      selectedXiIds = optimal.playerIds;
      captainPlayerId = optimal.captainPlayerId;
    }

    const xiPlayers = ratedRoster.filter((p) => selectedXiIds.includes(p.playerId));
    const avgXi =
      xiPlayers.length > 0
        ? xiPlayers.reduce((acc, p) => acc + p.rating, 0) / xiPlayers.length
        : 0;

    const xiCompleteRatio = Math.min(1, xiPlayers.length / 11);
    const xiWk = xiPlayers.filter((p) => p.playingRole === 'WICKETKEEPER').length;
    const xiBat = xiPlayers.filter((p) => p.playingRole === 'BATTER').length;
    const xiAr = xiPlayers.filter((p) => p.playingRole === 'ALL_ROUNDER').length;
    const xiBowl = xiPlayers.filter((p) => p.playingRole === 'BOWLER').length;

    let xiBalance = 0;
    if (xiWk >= 1) xiBalance += 4;
    if (xiBat >= 3) xiBalance += 4;
    if (xiAr >= 2) xiBalance += 4;
    if (xiBowl >= 3) xiBalance += 4;

    const playingXiRating =
      xiPlayers.length === 0
        ? 0
        : Math.min(
            100,
            Number(((avgXi * 0.72 + xiBalance) * xiCompleteRatio + (xiPlayers.length === 11 ? 12 : 0)).toFixed(1))
          );

    const combinedTotal200 = Number((squadRating + playingXiRating).toFixed(1));
    const combinedScore = Number((combinedTotal200 / 2).toFixed(1));

    results.push({
      franchiseCode: f.franchise_code,
      squadCount: effectiveCount,
      overseasCount: f.overseas_count,
      squadRating,
      playingXiRating,
      combinedScore,
      combinedTotal200,
      rank: 0,
      xiMode,
      xiSelectedCount: xiPlayers.length,
      selectedXiIds,
      captainPlayerId,
      breakdown: {
        avgSquadPlayerRating: Number(avgSquad.toFixed(1)),
        avgXiPlayerRating: Number(avgXi.toFixed(1)),
        battersCount,
        wkCount,
        allRoundersCount,
        bowlersCount,
        completenessScore,
        balanceScore,
      },
      playerRatings,
    });
  }

  // Rank franchises #1 to #10 by combinedScore (tie-break by playingXiRating then squadRating)
  const sorted = [...results].sort(
    (a, b) =>
      b.combinedTotal200 - a.combinedTotal200 ||
      b.playingXiRating - a.playingXiRating ||
      b.squadRating - a.squadRating
  );
  sorted.forEach((item, idx) => {
    item.rank = idx + 1;
  });

  return sorted;
}
