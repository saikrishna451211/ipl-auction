import crypto from 'crypto';
import type pg from 'pg';
import { pool, withTransaction } from '../db/pool.js';
import {
  analyzeAllFranchises,
  pickOptimalPlayingXi,
  type RosterPlayerForAnalysis,
} from './teamAnalyzer.js';
import {
  calculateMaxAllowedBidLakhs,
  computeRetentionDeductions,
  getIncrementLakhs,
  toCrores,
  toLakhs,
  validateBidForFranchise,
  type RoomConfig,
} from './auctionRules.js';

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(length = 6): string {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += ROOM_CODE_CHARS[crypto.randomInt(0, ROOM_CODE_CHARS.length)];
  }
  return code;
}

export interface CreateRoomInput {
  title: string;
  hostDisplayName: string;
  hostUserId?: string | null;
  auctionType: 'MEGA' | 'MINI' | 'CUSTOM';
  seasonYear: number;
  rulesMode: 'OFFICIAL' | 'CUSTOM';
  hostFranchiseCode?: string | null;
  customConfig?: Partial<RoomConfig>;
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

async function resolveSeasonRoomConfig(
  client: pg.PoolClient,
  input: {
    auctionType: 'MEGA' | 'MINI' | 'CUSTOM';
    seasonYear: number;
    rulesMode: 'OFFICIAL' | 'CUSTOM';
    customConfig?: Partial<RoomConfig>;
  }
): Promise<RoomConfig> {
  const rulesRes = await client.query(
    `SELECT * FROM season_rulesets
     WHERE season_year = $1 AND auction_type = $2
     LIMIT 1`,
    [input.seasonYear, input.auctionType === 'CUSTOM' ? 'CUSTOM' : input.auctionType]
  );

  let baseRules = rulesRes.rows[0];
  if (!baseRules && input.auctionType === 'MEGA') {
    const megaYear = input.seasonYear >= 2025 ? 2025 : 2022;
    const megaRes = await client.query(
      `SELECT * FROM season_rulesets WHERE season_year = $1 AND auction_type = 'MEGA' LIMIT 1`,
      [megaYear]
    );
    baseRules = megaRes.rows[0];
  }
  if (!baseRules && input.auctionType === 'MINI') {
    const miniYear = input.seasonYear >= 2027 ? 2027 : input.seasonYear >= 2026 ? 2026 : 2024;
    const miniRes = await client.query(
      `SELECT * FROM season_rulesets WHERE season_year = $1 AND auction_type = 'MINI' LIMIT 1`,
      [miniYear]
    );
    baseRules = miniRes.rows[0];
  }
  if (!baseRules) {
    const customRes = await client.query(
      `SELECT * FROM season_rulesets WHERE auction_type = 'CUSTOM' LIMIT 1`
    );
    baseRules = customRes.rows[0];
  }

  const officialConfig: RoomConfig = {
    auctionType: input.auctionType,
    seasonYear: input.seasonYear,
    rulesMode: input.rulesMode,
    basePurseCr: Number(baseRules.base_purse_cr),
    minSquadSize: Number(baseRules.min_squad_size),
    maxSquadSize: Number(baseRules.max_squad_size),
    maxOverseas: Number(baseRules.max_overseas),
    maxRetentions: Number(baseRules.max_retentions),
    maxCappedRetentions:
      baseRules.max_capped_retentions !== null ? Number(baseRules.max_capped_retentions) : null,
    maxUncappedRetentions:
      baseRules.max_uncapped_retentions !== null
        ? Number(baseRules.max_uncapped_retentions)
        : null,
    maxOverseasRetentions:
      baseRules.max_overseas_retentions !== null
        ? Number(baseRules.max_overseas_retentions)
        : null,
    retentionSlabs: baseRules.retention_slabs_json,
    rtmEnabled: Boolean(baseRules.rtm_enabled),
    rtmMode: baseRules.rtm_mode,
    rtmMaxCombinedWithRetentions: Number(baseRules.rtm_max_combined_with_retentions),
    bidIncrements: baseRules.bid_increments_json,
    basePriceTiersCr: baseRules.base_price_tiers_cr,
    timerSeconds: Number(baseRules.default_timer_seconds),
    tradeDurationSeconds: input.customConfig?.tradeDurationSeconds ?? 300,
    enableTrading: input.customConfig?.enableTrading ?? true,
    auctionOrder: 'RANDOMIZED',
    playerPoolFilter: {
      includeUncapped: true,
      includeOverseas: true,
    },
    matchFeeLakhs: Number(baseRules.match_fee_lakhs || 0),
  };

  return input.rulesMode === 'CUSTOM' || input.auctionType === 'CUSTOM'
    ? {
        ...officialConfig,
        ...input.customConfig,
        playerPoolFilter: {
          ...officialConfig.playerPoolFilter,
          ...(input.customConfig?.playerPoolFilter || {}),
        },
        auctionType: input.auctionType,
        seasonYear: input.seasonYear,
        rulesMode: input.rulesMode,
      }
    : {
        ...officialConfig,
        timerSeconds: input.customConfig?.timerSeconds || officialConfig.timerSeconds,
        tradeDurationSeconds:
          input.customConfig?.tradeDurationSeconds ?? officialConfig.tradeDurationSeconds,
        enableTrading: input.customConfig?.enableTrading ?? officialConfig.enableTrading,
        auctionOrder: input.customConfig?.auctionOrder || officialConfig.auctionOrder,
        playerPoolFilter: {
          ...officialConfig.playerPoolFilter,
          ...(input.customConfig?.playerPoolFilter || {}),
        },
      };
}

export async function createRoom(input: CreateRoomInput) {
  return withTransaction(async (client) => {
    const config = await resolveSeasonRoomConfig(client, input);

    // Unique room code
    let roomCode = generateRoomCode();
    for (let attempt = 0; attempt < 10; attempt++) {
      const exists = await client.query('SELECT 1 FROM auction_rooms WHERE room_code = $1', [
        roomCode,
      ]);
      if (exists.rowCount === 0) break;
      roomCode = generateRoomCode();
    }

    const roomRes = await client.query<{ id: string }>(
      `INSERT INTO auction_rooms (room_code, title, auction_type, season_year, rules_mode, config_json, status, trade_duration_seconds, retention_duration_seconds)
       VALUES ($1, $2, $3, $4, $5, $6, 'LOBBY', $7, 300)
       RETURNING id`,
      [
        roomCode,
        input.title.trim() || `IPL ${input.seasonYear} ${input.auctionType} Auction`,
        input.auctionType,
        input.seasonYear,
        input.rulesMode,
        JSON.stringify(config),
        config.tradeDurationSeconds ?? 300,
      ]
    );
    const roomId = roomRes.rows[0].id;

    const sessionToken = crypto.randomBytes(24).toString('hex');
    const hostRes = await client.query<{ id: string }>(
      `INSERT INTO room_participants (room_id, display_name, session_token, role, assigned_franchise_code, is_connected, user_id)
       VALUES ($1, $2, $3, 'HOST', $4, TRUE, $5)
       RETURNING id`,
      [roomId, input.hostDisplayName.trim(), sessionToken, input.hostFranchiseCode || null, input.hostUserId || null]
    );
    const hostId = hostRes.rows[0].id;

    await client.query('UPDATE auction_rooms SET host_participant_id = $1 WHERE id = $2', [
      hostId,
      roomId,
    ]);

    // Initialize all 10 official IPL franchises for this room
    const franchisesRes = await client.query<{ code: string }>('SELECT code FROM franchises ORDER BY code');
    const snapshotsRes = await client.query(
      'SELECT * FROM season_franchise_snapshots WHERE season_year = $1',
      [input.seasonYear]
    );
    const snapshotByCode = new Map(snapshotsRes.rows.map((r) => [r.franchise_code, r]));

    for (const f of franchisesRes.rows) {
      const snap =
        input.auctionType === 'MINI' && input.rulesMode === 'OFFICIAL'
          ? snapshotByCode.get(f.code)
          : undefined;
      const totalPurse = snap ? Number(snap.total_purse_cr) : config.basePurseCr;
      const rtmTotal = config.rtmEnabled ? config.rtmMaxCombinedWithRetentions : 0;

      await client.query(
        `INSERT INTO room_franchises (
           room_id, franchise_code, total_purse_cr, remaining_purse_cr,
           rtm_cards_total, rtm_cards_remaining
         ) VALUES ($1, $2, $3, $3, $4, $4)`,
        [roomId, f.code, totalPurse, rtmTotal]
      );
    }

    // For Mini Auctions with official rules, preload retained/traded players for the season
    if (input.auctionType === 'MINI') {
      await preloadOfficialRetentionsInternal(client, roomId, input.seasonYear, config);
    }

    return {
      roomId,
      roomCode,
      participantId: hostId,
      sessionToken,
    };
  });
}

async function preloadOfficialRetentionsInternal(
  client: pg.PoolClient,
  roomId: string,
  seasonYear: number,
  config: RoomConfig,
  onlyFranchiseCode?: string
) {
  const retainedRes = await client.query<{
    player_id: string;
    current_franchise_code: string;
    retention_price_cr: string | null;
    is_capped: boolean;
    is_overseas: boolean;
  }>(
    `SELECT sp.player_id, sp.current_franchise_code, sp.retention_price_cr, sp.is_capped, p.is_overseas
     FROM season_player_pools sp
     JOIN players p ON p.id = sp.player_id
     WHERE sp.season_year = $1
       AND sp.pre_auction_status IN ('RETAINED', 'TRADED')
       AND sp.current_franchise_code IS NOT NULL
       ${onlyFranchiseCode ? 'AND sp.current_franchise_code = $2' : ''}
     ORDER BY sp.retention_price_cr DESC NULLS LAST, p.name ASC`,
    onlyFranchiseCode ? [seasonYear, onlyFranchiseCode] : [seasonYear]
  );

  const byFranchise = new Map<string, typeof retainedRes.rows>();
  for (const row of retainedRes.rows) {
    const arr = byFranchise.get(row.current_franchise_code) || [];
    arr.push(row);
    byFranchise.set(row.current_franchise_code, arr);
  }

  for (const [fCode, rows] of byFranchise.entries()) {
    const trimmed = rows.slice(0, config.maxRetentions);
    const items = trimmed.map((r) => ({
      playerId: r.player_id,
      isCapped: r.is_capped,
      isOverseas: r.is_overseas,
      requestedSalaryCr: r.retention_price_cr ? Number(r.retention_price_cr) : null,
    }));

    // For mini auctions with snapshot purses, adjust remaining purse from snapshot if available
    await applyFranchiseRetentionsInternal(client, roomId, fCode, items, config, true);
  }
}

async function applyFranchiseRetentionsInternal(
  client: pg.PoolClient,
  roomId: string,
  franchiseCode: string,
  items: Array<{
    playerId: string;
    isCapped: boolean;
    isOverseas: boolean;
    requestedSalaryCr?: number | null;
  }>,
  config: RoomConfig,
  useMiniSnapshotIfPresent = false
) {
  const rfRes = await client.query(
    'SELECT * FROM room_franchises WHERE room_id = $1 AND franchise_code = $2 FOR UPDATE',
    [roomId, franchiseCode]
  );
  if (rfRes.rowCount === 0) throw new Error(`Franchise ${franchiseCode} not found in room.`);
  const rf = rfRes.rows[0];

  const calc = computeRetentionDeductions(items, config, Number(rf.total_purse_cr));
  if (!calc.ok && !useMiniSnapshotIfPresent) {
    throw new Error(calc.error || 'Retention rule validation failed.');
  }

  await client.query('DELETE FROM room_retentions WHERE room_id = $1 AND franchise_code = $2', [
    roomId,
    franchiseCode,
  ]);

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const computed = calc.items[i] || {
      slotNumber: i + 1,
      deductionCr: Number((item.requestedSalaryCr ?? 1.0).toFixed(2)),
      actualSalaryCr: Number((item.requestedSalaryCr ?? 1.0).toFixed(2)),
    };
    await client.query(
      `INSERT INTO room_retentions (
         room_id, franchise_code, player_id, slot_number, is_capped, is_overseas, deduction_cr, actual_salary_cr
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        roomId,
        franchiseCode,
        item.playerId,
        computed.slotNumber,
        item.isCapped,
        item.isOverseas,
        computed.deductionCr,
        computed.actualSalaryCr,
      ]
    );
  }

  let totalPurse = Number(rf.total_purse_cr);
  let retentionSpent = calc.totalDeductionCr;

  // In official Mini Auctions (2026, 2027), remaining squad members not in our subset catalog still account for snapshot purse
  if (useMiniSnapshotIfPresent && config.auctionType === 'MINI' && config.rulesMode === 'OFFICIAL') {
    const snapRes = await client.query(
      'SELECT * FROM season_franchise_snapshots WHERE season_year = $1 AND franchise_code = $2',
      [config.seasonYear, franchiseCode]
    );
    if (snapRes.rows[0]) {
      const snap = snapRes.rows[0];
      totalPurse = Number(snap.total_purse_cr);
      retentionSpent = Number(snap.retained_spent_cr);
      const remainingPurse = Number(snap.remaining_purse_cr);
      const squadCount = Number(snap.retained_players_count);
      const overseasCount = Number(snap.overseas_retained_count);

      await client.query(
        `UPDATE room_franchises SET
           total_purse_cr = $1,
           retention_spent_cr = $2,
           remaining_purse_cr = $3,
           retained_count = $4,
           capped_retained_count = $5,
           uncapped_retained_count = $6,
           overseas_retained_count = $7,
           rtm_cards_total = 0,
           rtm_cards_remaining = 0,
           squad_count = $4,
           overseas_count = $7
         WHERE room_id = $8 AND franchise_code = $9`,
        [
          totalPurse,
          retentionSpent,
          remainingPurse,
          squadCount,
          items.filter((x) => x.isCapped).length,
          items.filter((x) => !x.isCapped).length,
          overseasCount,
          roomId,
          franchiseCode,
        ]
      );
      return;
    }
  }

  const remainingPurse = toCrores(toLakhs(totalPurse) - toLakhs(retentionSpent) - toLakhs(rf.auction_spent_cr));
  const cappedCount = items.filter((x) => x.isCapped).length;
  const uncappedCount = items.filter((x) => !x.isCapped).length;
  const overseasCount = items.filter((x) => x.isOverseas).length;

  await client.query(
    `UPDATE room_franchises SET
       retention_spent_cr = $1,
       remaining_purse_cr = $2,
       retained_count = $3,
       capped_retained_count = $4,
       uncapped_retained_count = $5,
       overseas_retained_count = $6,
       rtm_cards_total = $7,
       rtm_cards_remaining = $7,
       squad_count = $3 + (SELECT COUNT(*)::int FROM room_auction_lots WHERE room_id = $8 AND winning_franchise_code = $9 AND status = 'SOLD'),
       overseas_count = $6 + (SELECT COUNT(*)::int FROM room_auction_lots l JOIN players p ON p.id = l.player_id WHERE l.room_id = $8 AND l.winning_franchise_code = $9 AND l.status = 'SOLD' AND p.is_overseas = TRUE)
     WHERE room_id = $8 AND franchise_code = $9`,
    [
      retentionSpent,
      remainingPurse,
      items.length,
      cappedCount,
      uncappedCount,
      overseasCount,
      calc.rtmCardsAwarded,
      roomId,
      franchiseCode,
    ]
  );
}

export async function joinRoom(
  roomCode: string,
  displayName: string,
  existingToken?: string | null,
  userId?: string | null
) {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT id, room_code, status FROM auction_rooms WHERE room_code = $1', [
      roomCode.trim().toUpperCase(),
    ]);
    if (roomRes.rowCount === 0) {
      throw new Error(`No auction room found with code "${roomCode.toUpperCase()}".`);
    }
    const room = roomRes.rows[0];

    if (userId) {
      const byUser = await client.query(
        'SELECT * FROM room_participants WHERE room_id = $1 AND user_id = $2',
        [room.id, userId]
      );
      if (byUser.rows[0]) {
        if (byUser.rows[0].is_banned) {
          throw new Error('You have been banned from this auction room by the Judiciary poll.');
        }
        await client.query(
          'UPDATE room_participants SET is_connected = TRUE, display_name = COALESCE($1, display_name), last_seen_at = NOW() WHERE id = $2',
          [displayName.trim() || null, byUser.rows[0].id]
        );
        return {
          roomId: room.id,
          roomCode: room.room_code,
          participantId: byUser.rows[0].id,
          sessionToken: byUser.rows[0].session_token,
          reconnected: true,
        };
      }
    }

    if (existingToken) {
      const existing = await client.query(
        'SELECT * FROM room_participants WHERE room_id = $1 AND session_token = $2',
        [room.id, existingToken]
      );
      if (existing.rows[0]) {
        if (existing.rows[0].is_banned) {
          throw new Error('You have been banned from this auction room by the Judiciary poll.');
        }
        await client.query(
          'UPDATE room_participants SET is_connected = TRUE, display_name = COALESCE($1, display_name), user_id = COALESCE(user_id, $3), last_seen_at = NOW() WHERE id = $2',
          [displayName.trim() || null, existing.rows[0].id, userId || null]
        );
        return {
          roomId: room.id,
          roomCode: room.room_code,
          participantId: existing.rows[0].id,
          sessionToken: existingToken,
          reconnected: true,
        };
      }
    }

    const sessionToken = crypto.randomBytes(24).toString('hex');
    const partRes = await client.query<{ id: string }>(
      `INSERT INTO room_participants (room_id, display_name, session_token, role, is_connected, user_id)
       VALUES ($1, $2, $3, 'FRANCHISE_OWNER', TRUE, $4)
       RETURNING id`,
      [room.id, displayName.trim(), sessionToken, userId || null]
    );

    return {
      roomId: room.id,
      roomCode: room.room_code,
      participantId: partRes.rows[0].id,
      sessionToken,
      reconnected: false,
    };
  });
}

export async function assignFranchise(
  roomId: string,
  actorParticipantId: string,
  targetParticipantId: string,
  franchiseCode: string | null
) {
  return withTransaction(async (client) => {
    const actor = await client.query(
      'SELECT * FROM room_participants WHERE id = $1 AND room_id = $2',
      [actorParticipantId, roomId]
    );
    if (!actor.rows[0]) throw new Error('Participant not found.');
    const isHost = actor.rows[0].role === 'HOST';
    if (!isHost && actorParticipantId !== targetParticipantId) {
      throw new Error('Only the host can assign franchises to other participants.');
    }

    if (franchiseCode) {
      const taken = await client.query(
        'SELECT id, display_name FROM room_participants WHERE room_id = $1 AND assigned_franchise_code = $2 AND id <> $3',
        [roomId, franchiseCode, targetParticipantId]
      );
      if (taken.rows[0]) {
        if (!isHost) {
          throw new Error(`${franchiseCode} is already assigned to ${taken.rows[0].display_name}.`);
        }
        // Host override: unassign previous owner
        await client.query(
          'UPDATE room_participants SET assigned_franchise_code = NULL WHERE id = $1',
          [taken.rows[0].id]
        );
      }

      // Disable AI when a human takes control
      await client.query(
        'UPDATE room_franchises SET auto_bid_enabled = FALSE WHERE room_id = $1 AND franchise_code = $2',
        [roomId, franchiseCode]
      );
    }

    await client.query(
      'UPDATE room_participants SET assigned_franchise_code = $1 WHERE id = $2 AND room_id = $3',
      [franchiseCode, targetParticipantId, roomId]
    );
  });
}

export async function toggleFranchiseAi(
  roomId: string,
  hostParticipantId: string,
  franchiseCode: string,
  enabled: boolean
) {
  const host = await pool.query(
    "SELECT 1 FROM room_participants WHERE id = $1 AND room_id = $2 AND role = 'HOST'",
    [hostParticipantId, roomId]
  );
  if (host.rowCount === 0) throw new Error('Only host can toggle AI bidding.');

  await pool.query(
    'UPDATE room_franchises SET auto_bid_enabled = $1 WHERE room_id = $2 AND franchise_code = $3',
    [enabled, roomId, franchiseCode]
  );
}

export async function saveFranchiseRetentions(
  roomId: string,
  actorParticipantId: string,
  franchiseCode: string,
  retentions: Array<{ playerId: string; requestedSalaryCr?: number | null }>
) {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    if (!roomRes.rows[0]) throw new Error('Room not found.');
    const room = roomRes.rows[0];
    if (room.status === 'LIVE' || room.status === 'COMPLETED') {
      throw new Error('Cannot modify retentions after the live auction has started.');
    }

    const actorRes = await client.query(
      'SELECT * FROM room_participants WHERE id = $1 AND room_id = $2',
      [actorParticipantId, roomId]
    );
    const actor = actorRes.rows[0];
    if (!actor) throw new Error('Participant not found.');
    if (actor.is_banned) throw new Error('You have been banned from this auction room.');
    if (actor.role !== 'HOST' && actor.assigned_franchise_code !== franchiseCode) {
      throw new Error(`You can only manage retentions for ${actor.assigned_franchise_code || 'your assigned franchise'}.`);
    }

    const config: RoomConfig = room.config_json;
    const playerIds = retentions.map((r) => r.playerId);
    const pRes =
      playerIds.length > 0
        ? await client.query<{
            id: string;
            is_overseas: boolean;
            pool_capped: boolean | null;
            player_capped: boolean;
          }>(
            `SELECT p.id, p.is_overseas, sp.is_capped AS pool_capped, p.is_capped AS player_capped
             FROM players p
             LEFT JOIN season_player_pools sp ON sp.player_id = p.id AND sp.season_year = $2
             WHERE p.id = ANY($1::uuid[])`,
            [playerIds, room.season_year]
          )
        : { rows: [] };

    const pMap = new Map(pRes.rows.map((r) => [r.id, r]));
    const items = retentions.map((r) => {
      const p = pMap.get(r.playerId);
      if (!p) throw new Error(`Player ${r.playerId} not found.`);
      return {
        playerId: r.playerId,
        isCapped: p.pool_capped ?? p.player_capped,
        isOverseas: p.is_overseas,
        requestedSalaryCr: r.requestedSalaryCr ?? null,
      };
    });

    await applyFranchiseRetentionsInternal(client, roomId, franchiseCode, items, config, false);
  });
}

export async function loadOfficialRetentionsForRoom(
  roomId: string,
  actorParticipantId: string,
  franchiseCode?: string
) {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (!room) throw new Error('Room not found.');

    const actorRes = await client.query(
      'SELECT * FROM room_participants WHERE id = $1 AND room_id = $2',
      [actorParticipantId, roomId]
    );
    const actor = actorRes.rows[0];
    if (!actor) throw new Error('Participant not found.');
    if (actor.role !== 'HOST' && (!franchiseCode || actor.assigned_franchise_code !== franchiseCode)) {
      throw new Error('Unauthorized to load official retentions.');
    }

    await preloadOfficialRetentionsInternal(
      client,
      roomId,
      room.season_year,
      room.config_json,
      franchiseCode
    );
  });
}

export async function transitionRoomToRetention(
  roomId: string,
  hostParticipantId: string,
  durationSeconds = 300
) {
  return withTransaction(async (client) => {
    const host = await client.query(
      "SELECT 1 FROM room_participants WHERE id = $1 AND room_id = $2 AND role = 'HOST'",
      [hostParticipantId, roomId]
    );
    if (host.rowCount === 0) throw new Error('Only host can advance the room.');

    const seconds = Math.max(30, Math.min(1800, durationSeconds));
    await client.query(
      'UPDATE room_franchises SET retention_locked = FALSE WHERE room_id = $1',
      [roomId]
    );
    await client.query(
      `UPDATE auction_rooms
       SET status = 'RETENTION',
           retention_duration_seconds = $2,
           retention_expires_at = NOW() + ($2::int * interval '1 second'),
           updated_at = NOW()
       WHERE id = $1`,
      [roomId, seconds]
    );
    return { durationSeconds: seconds };
  });
}

async function openTradeWindowInternal(
  client: pg.PoolClient,
  roomId: string,
  durationSeconds?: number
) {
  const roomRes = await client.query('SELECT trade_duration_seconds FROM auction_rooms WHERE id = $1', [roomId]);
  const defaultTradeSec = roomRes.rows[0]?.trade_duration_seconds || 300;
  const seconds = Math.max(30, Math.min(1800, durationSeconds || defaultTradeSec));

  await client.query('UPDATE room_franchises SET retention_locked = TRUE WHERE room_id = $1', [roomId]);
  await client.query('DELETE FROM room_trade_end_votes WHERE room_id = $1', [roomId]);
  await client.query(
    `UPDATE auction_rooms
     SET status = 'TRADING',
         retention_expires_at = NULL,
         trade_duration_seconds = $2,
         trade_expires_at = NOW() + ($2::int * interval '1 second'),
         updated_at = NOW()
     WHERE id = $1`,
    [roomId, seconds]
  );
  return { durationSeconds: seconds };
}

export async function submitFranchiseRetentions(
  roomId: string,
  actorParticipantId: string,
  franchiseCode: string,
  retentions?: Array<{ playerId: string; requestedSalaryCr?: number | null }>
) {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (!room) throw new Error('Room not found.');
    if (room.status !== 'RETENTION' && room.status !== 'LOBBY') {
      throw new Error('Retention submission is only available before Trading/Auction starts.');
    }

    const actorRes = await client.query(
      'SELECT * FROM room_participants WHERE id = $1 AND room_id = $2',
      [actorParticipantId, roomId]
    );
    const actor = actorRes.rows[0];
    if (!actor) throw new Error('Participant not found.');
    if (actor.is_banned) throw new Error('You have been banned from this auction room.');
    if (actor.role !== 'HOST' && actor.assigned_franchise_code !== franchiseCode) {
      throw new Error(`You can only submit retentions for ${actor.assigned_franchise_code || 'your assigned franchise'}.`);
    }

    if (retentions) {
      const config: RoomConfig = room.config_json;
      const playerIds = retentions.map((r) => r.playerId);
      const pRes =
        playerIds.length > 0
          ? await client.query<{
              id: string;
              is_overseas: boolean;
              pool_capped: boolean | null;
              player_capped: boolean;
            }>(
              `SELECT p.id, p.is_overseas, sp.is_capped AS pool_capped, p.is_capped AS player_capped
               FROM players p
               LEFT JOIN season_player_pools sp ON sp.player_id = p.id AND sp.season_year = $2
               WHERE p.id = ANY($1::uuid[])`,
              [playerIds, room.season_year]
            )
          : { rows: [] };
      const pMap = new Map(pRes.rows.map((r) => [r.id, r]));
      const items = retentions.map((r) => {
        const p = pMap.get(r.playerId);
        if (!p) throw new Error(`Player ${r.playerId} not found.`);
        return {
          playerId: r.playerId,
          isCapped: p.pool_capped ?? p.player_capped,
          isOverseas: p.is_overseas,
          requestedSalaryCr: r.requestedSalaryCr ?? null,
        };
      });
      await applyFranchiseRetentionsInternal(client, roomId, franchiseCode, items, config, false);
    }

    await client.query(
      'UPDATE room_franchises SET retention_locked = TRUE WHERE room_id = $1 AND franchise_code = $2',
      [roomId, franchiseCode]
    );

    // Check if ALL human-assigned franchises have submitted their retentions
    const assignedRes = await client.query<{ franchise_code: string; retention_locked: boolean }>(
      `SELECT DISTINCT rf.franchise_code, rf.retention_locked
       FROM room_participants rp
       JOIN room_franchises rf ON rf.room_id = rp.room_id AND rf.franchise_code = rp.assigned_franchise_code
       WHERE rp.room_id = $1 AND rp.assigned_franchise_code IS NOT NULL`,
      [roomId]
    );

    const allSubmitted =
      assignedRes.rows.length > 0 && assignedRes.rows.every((row) => Boolean(row.retention_locked));

    let movedToTrading = false;
    if (allSubmitted && room.status === 'RETENTION') {
      await openTradeWindowInternal(client, roomId);
      movedToTrading = true;
    }

    return {
      submittedFranchise: franchiseCode,
      allSubmitted,
      movedToTrading,
    };
  });
}

export async function endRetentionPhase(roomId: string, hostParticipantId?: string) {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (!room) throw new Error('Room not found.');

    if (hostParticipantId) {
      const host = await client.query(
        "SELECT 1 FROM room_participants WHERE id = $1 AND room_id = $2 AND role = 'HOST'",
        [hostParticipantId, roomId]
      );
      if (host.rowCount === 0) throw new Error('Only host can end the Retention phase.');
    }

    if (room.status !== 'RETENTION') return { movedToTrading: false };

    await openTradeWindowInternal(client, roomId);
    return { movedToTrading: true };
  });
}

async function recordAuctionHistoryForRoom(client: pg.PoolClient, roomId: string) {
  const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1', [roomId]);
  const room = roomRes.rows[0];
  if (!room) return;
  const config: RoomConfig = room.config_json;

  const [participantsRes, franchisesRes, retRes, soldRes, xiRes] = await Promise.all([
    client.query(
      `SELECT id, user_id, assigned_franchise_code, is_banned
       FROM room_participants
       WHERE room_id = $1 AND user_id IS NOT NULL AND is_banned = FALSE`,
      [roomId]
    ),
    client.query('SELECT * FROM room_franchises WHERE room_id = $1', [roomId]),
    client.query(
      `SELECT rr.*, p.name, p.nationality, p.is_overseas, p.playing_role, p.is_capped, p.stats_json
       FROM room_retentions rr JOIN players p ON p.id = rr.player_id WHERE rr.room_id = $1`,
      [roomId]
    ),
    client.query(
      `SELECT l.*, p.name, p.nationality, p.is_overseas, p.playing_role, p.is_capped, p.stats_json
       FROM room_auction_lots l JOIN players p ON p.id = l.player_id
       WHERE l.room_id = $1 AND l.status = 'SOLD'`,
      [roomId]
    ),
    client.query('SELECT * FROM room_playing_xis WHERE room_id = $1', [roomId]),
  ]);

  if (participantsRes.rowCount === 0) return;

  const rosterByFranchise = new Map<string, RosterPlayerForAnalysis[]>();
  const displaySquadByFranchise = new Map<
    string,
    Array<{ name: string; role: string; priceCr: number; method: string }>
  >();

  for (const r of retRes.rows) {
    const arr = rosterByFranchise.get(r.franchise_code) || [];
    arr.push({
      playerId: r.player_id,
      name: r.name,
      nationality: r.nationality,
      isOverseas: Boolean(r.is_overseas),
      playingRole: r.playing_role,
      isCapped: Boolean(r.is_capped),
      priceCr: Number(r.deduction_cr),
      acquisitionMethod: 'RETAINED',
      statsJson: r.stats_json,
    });
    rosterByFranchise.set(r.franchise_code, arr);

    const disp = displaySquadByFranchise.get(r.franchise_code) || [];
    disp.push({
      name: r.name,
      role: r.playing_role,
      priceCr: Number(r.deduction_cr),
      method: 'RETAINED',
    });
    displaySquadByFranchise.set(r.franchise_code, disp);
  }

  for (const s of soldRes.rows) {
    if (!s.winning_franchise_code) continue;
    const arr = rosterByFranchise.get(s.winning_franchise_code) || [];
    arr.push({
      playerId: s.player_id,
      name: s.name,
      nationality: s.nationality,
      isOverseas: Boolean(s.is_overseas),
      playingRole: s.playing_role,
      isCapped: Boolean(s.is_capped),
      priceCr: Number(s.final_price_cr),
      acquisitionMethod: s.acquisition_method,
      statsJson: s.stats_json,
    });
    rosterByFranchise.set(s.winning_franchise_code, arr);

    const disp = displaySquadByFranchise.get(s.winning_franchise_code) || [];
    disp.push({
      name: s.name,
      role: s.playing_role,
      priceCr: Number(s.final_price_cr),
      method: s.acquisition_method || 'AUCTION',
    });
    displaySquadByFranchise.set(s.winning_franchise_code, disp);
  }

  const savedXiByFranchise = new Map<
    string,
    { playerIds: string[]; captainPlayerId: string | null; mode: 'MANUAL' | 'AI' }
  >();
  for (const row of xiRes.rows) {
    savedXiByFranchise.set(row.franchise_code, {
      playerIds: row.player_ids || [],
      captainPlayerId: row.captain_player_id || null,
      mode: row.selection_mode,
    });
  }

  const analysis = analyzeAllFranchises({
    franchises: franchisesRes.rows,
    rosterByFranchise,
    savedXiByFranchise,
    minSquadSize: config.minSquadSize,
    maxSquadSize: config.maxSquadSize,
  });
  const analysisByCode = new Map(analysis.map((a) => [a.franchiseCode, a]));
  const franchiseByCode = new Map(franchisesRes.rows.map((f) => [f.franchise_code, f]));

  const touchedUsers = new Set<string>();
  const roundNo = Number(room.auction_round_number || 1);

  for (const p of participantsRes.rows) {
    const fCode = p.assigned_franchise_code as string | null;
    const fStats = fCode ? analysisByCode.get(fCode) : undefined;
    const fRow = fCode ? franchiseByCode.get(fCode) : undefined;
    const playersList = fCode ? (displaySquadByFranchise.get(fCode) || []).slice(0, 25) : [];

    await client.query(
      `INSERT INTO user_auction_history (
         user_id, room_id, room_code, room_title, auction_round_number,
         season_year, auction_type, franchise_code, final_rank,
         squad_count, squad_rating, playing_xi_rating, combined_score,
         remaining_purse_cr, players_acquired_json, completed_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb,NOW())
       ON CONFLICT (user_id, room_id, auction_round_number)
       DO UPDATE SET
         room_title = EXCLUDED.room_title,
         season_year = EXCLUDED.season_year,
         auction_type = EXCLUDED.auction_type,
         franchise_code = EXCLUDED.franchise_code,
         final_rank = EXCLUDED.final_rank,
         squad_count = EXCLUDED.squad_count,
         squad_rating = EXCLUDED.squad_rating,
         playing_xi_rating = EXCLUDED.playing_xi_rating,
         combined_score = EXCLUDED.combined_score,
         remaining_purse_cr = EXCLUDED.remaining_purse_cr,
         players_acquired_json = EXCLUDED.players_acquired_json,
         completed_at = NOW()`,
      [
        p.user_id,
        room.id,
        room.room_code,
        room.title,
        roundNo,
        room.season_year,
        room.auction_type,
        fCode,
        fStats?.rank ?? null,
        fStats?.squadCount ?? 0,
        fStats?.squadRating ?? 0,
        fStats?.playingXiRating ?? 0,
        fStats?.combinedScore ?? 0,
        fRow ? Number(fRow.remaining_purse_cr) : 0,
        JSON.stringify(playersList),
      ]
    );
    touchedUsers.add(p.user_id);
  }

  for (const uid of touchedUsers) {
    await client.query(
      `DELETE FROM user_auction_history
       WHERE user_id = $1
         AND id NOT IN (
           SELECT id FROM user_auction_history
           WHERE user_id = $1
           ORDER BY completed_at DESC
           LIMIT 25
         )`,
      [uid]
    );
  }
}

export async function getUserAuctionHistory(userId: string) {
  const res = await pool.query(
    `SELECT * FROM user_auction_history
     WHERE user_id = $1
     ORDER BY completed_at DESC
     LIMIT 25`,
    [userId]
  );
  return res.rows.map((r) => ({
    ...r,
    squad_rating: Number(r.squad_rating),
    playing_xi_rating: Number(r.playing_xi_rating),
    combined_score: Number(r.combined_score),
    remaining_purse_cr: Number(r.remaining_purse_cr),
  }));
}

export async function endAuctionEarly(roomId: string, hostParticipantId: string) {
  return withTransaction(async (client) => {
    const host = await client.query(
      "SELECT 1 FROM room_participants WHERE id = $1 AND room_id = $2 AND role = 'HOST'",
      [hostParticipantId, roomId]
    );
    if (host.rowCount === 0) throw new Error('Only host can end the auction stage.');

    await client.query(
      "UPDATE room_auction_lots SET timer_expires_at = NULL WHERE room_id = $1 AND status IN ('ACTIVE','RTM_DECISION','RTM_COUNTER_BID','RTM_FINAL_MATCH')",
      [roomId]
    );
    await client.query(
      `UPDATE auction_rooms
       SET status = 'COMPLETED',
           current_lot_id = NULL,
           current_auction_set = NULL,
           pool_vote_expires_at = NULL,
           pool_preview_expires_at = NULL,
           nomination_expires_at = NULL,
           updated_at = NOW()
       WHERE id = $1`,
      [roomId]
    );
    await recordAuctionHistoryForRoom(client, roomId);
    return { completed: true };
  });
}

export async function startLiveAuction(roomId: string, hostParticipantId: string) {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (!room) throw new Error('Room not found.');

    const host = await client.query(
      "SELECT 1 FROM room_participants WHERE id = $1 AND room_id = $2 AND role = 'HOST'",
      [hostParticipantId, roomId]
    );
    if (host.rowCount === 0) throw new Error('Only host can start the live auction.');

    const config: RoomConfig = room.config_json;

    // Lock retentions for all franchises
    await client.query('UPDATE room_franchises SET retention_locked = TRUE WHERE room_id = $1', [roomId]);

    // Check if lots already exist
    const existingLots = await client.query(
      'SELECT id FROM room_auction_lots WHERE room_id = $1 LIMIT 1',
      [roomId]
    );

    if (existingLots.rowCount === 0) {
      const retainedRes = await client.query<{ player_id: string }>(
        'SELECT player_id FROM room_retentions WHERE room_id = $1',
        [roomId]
      );
      const retainedIds = new Set(retainedRes.rows.map((r) => r.player_id));

      const poolRes = await client.query<{
        player_id: string;
        previous_franchise_code: string | null;
        pre_auction_status: string;
        base_price_cr: string;
        auction_set: string;
        set_order: number;
        is_capped: boolean;
        is_overseas: boolean;
        playing_role: string;
        name: string;
      }>(
        `SELECT sp.player_id, sp.previous_franchise_code, sp.pre_auction_status,
                sp.base_price_cr, sp.auction_set, sp.set_order, sp.is_capped,
                p.is_overseas, p.playing_role, p.name
         FROM season_player_pools sp
         JOIN players p ON p.id = sp.player_id
         WHERE sp.season_year = $1`,
        [room.season_year]
      );

      let candidates = poolRes.rows.filter((p) => {
        if (retainedIds.has(p.player_id)) return false;
        // In official Mini Auctions, players marked RETAINED/TRADED are already retained
        if (room.auction_type === 'MINI' && (p.pre_auction_status === 'RETAINED' || p.pre_auction_status === 'TRADED')) {
          return false;
        }
        if (config.playerPoolFilter?.includeUncapped === false && !p.is_capped) return false;
        if (config.playerPoolFilter?.includeOverseas === false && p.is_overseas) return false;
        if (
          config.playerPoolFilter?.sets?.length &&
          !config.playerPoolFilter.sets.includes(p.auction_set)
        ) {
          return false;
        }
        return true;
      });

      // Group candidates by pool set in official order, then randomize player order within every pool
      const setMap = new Map<string, { minSetOrder: number; items: typeof candidates }>();
      for (const c of candidates) {
        const entry = setMap.get(c.auction_set) || { minSetOrder: c.set_order, items: [] };
        entry.minSetOrder = Math.min(entry.minSetOrder, c.set_order);
        entry.items.push(c);
        setMap.set(c.auction_set, entry);
      }

      const orderedSets = Array.from(setMap.entries()).sort((a, b) => a[1].minSetOrder - b[1].minSetOrder);
      const randomizedList: typeof candidates = [];
      for (const [, group] of orderedSets) {
        randomizedList.push(...shuffleArray(group.items));
      }

      if (randomizedList.length === 0) {
        throw new Error('No eligible players remain in the auction pool with the current filters.');
      }

      for (let i = 0; i < randomizedList.length; i++) {
        const c = randomizedList[i];
        await client.query(
          `INSERT INTO room_auction_lots (
             room_id, player_id, lot_order, auction_set, base_price_cr, previous_franchise_code, status
           ) VALUES ($1,$2,$3,$4,$5,$6,'QUEUED')`,
          [roomId, c.player_id, i + 1, c.auction_set, Number(c.base_price_cr), c.previous_franchise_code]
        );
      }
    }

    // Enter 2-minute Pool Preview for the opening set (e.g. Marquee List) before randomized bidding begins
    const firstPoolRes = await client.query<{ auction_set: string }>(
      `SELECT auction_set FROM room_auction_lots
       WHERE room_id = $1 AND status = 'QUEUED'
       ORDER BY lot_order ASC
       LIMIT 1`,
      [roomId]
    );
    const firstSet = firstPoolRes.rows[0]?.auction_set || null;
    if (!firstSet) {
      throw new Error('No eligible queued players found to start auction.');
    }

    await client.query(
      `UPDATE auction_rooms
       SET status = 'POOL_PREVIEW',
           current_lot_id = NULL,
           current_auction_set = $2,
           pool_vote_expires_at = NULL,
           pool_preview_duration_seconds = 120,
           pool_preview_expires_at = NOW() + interval '120 seconds',
           updated_at = NOW()
       WHERE id = $1`,
      [roomId, firstSet]
    );

    return {
      enteredPoolPreview: true,
      previewSet: firstSet,
      durationSeconds: 120,
    };
  });
}

async function activateNextLotInternal(
  client: pg.PoolClient,
  roomId: string,
  timerSeconds: number,
  options: { skipVoting?: boolean; skipUnsoldRound?: boolean } = {}
): Promise<{
  activatedLotId: string | null;
  completed: boolean;
  switchedSet?: string | null;
  startedUnsoldRound?: boolean;
  enteredPoolVoting?: boolean;
  enteredPoolPreview?: boolean;
  previewSet?: string | null;
}> {
  const roomRes = await client.query<{
    current_auction_set: string | null;
    accelerated_round_done: boolean;
  }>('SELECT current_auction_set, accelerated_round_done FROM auction_rooms WHERE id = $1', [roomId]);
  const currentSet = roomRes.rows[0]?.current_auction_set || null;
  const acceleratedRoundDone = Boolean(roomRes.rows[0]?.accelerated_round_done);

  let chosenLotId: string | null = null;
  let chosenSet: string | null = currentSet;
  let startedUnsoldRound = false;

  // Pick a random remaining QUEUED player in the active pool so order stays randomized
  if (currentSet) {
    const sameSetRes = await client.query<{ id: string }>(
      `SELECT id FROM room_auction_lots
       WHERE room_id = $1 AND status = 'QUEUED' AND auction_set = $2
       ORDER BY RANDOM()
       LIMIT 1
       FOR UPDATE`,
      [roomId, currentSet]
    );
    if (sameSetRes.rows[0]) {
      chosenLotId = sameSetRes.rows[0].id;
    }
  }

  // Current pool finished! Decide whether to enter Pool Voting, 2-min Pool Preview, or Unsold Accelerated Round
  if (!chosenLotId) {
    const remainingPoolsRes = await client.query<{
      auction_set: string;
      cnt: number;
      min_order: number;
    }>(
      `SELECT auction_set, COUNT(*)::int AS cnt, MIN(lot_order)::int AS min_order
       FROM room_auction_lots
       WHERE room_id = $1 AND status = 'QUEUED'
       GROUP BY auction_set
       ORDER BY min_order ASC`,
      [roomId]
    );
    const remainingPools = remainingPoolsRes.rows;

    if (remainingPools.length > 0 && !options.skipVoting) {
      if (remainingPools.length > 1) {
        await client.query('DELETE FROM room_pool_votes WHERE room_id = $1', [roomId]);
        await client.query(
          `UPDATE auction_rooms
           SET status = 'POOL_VOTING',
               current_lot_id = NULL,
               current_auction_set = NULL,
               pool_preview_expires_at = NULL,
               pool_vote_expires_at = NOW() + interval '60 seconds',
               updated_at = NOW()
           WHERE id = $1`,
          [roomId]
        );
        return { activatedLotId: null, completed: false, enteredPoolVoting: true };
      }

      const nextSingleSet = remainingPools[0].auction_set;
      await client.query(
        `UPDATE auction_rooms
         SET status = 'POOL_PREVIEW',
             current_lot_id = NULL,
             current_auction_set = $2,
             pool_vote_expires_at = NULL,
             pool_preview_duration_seconds = 120,
             pool_preview_expires_at = NOW() + interval '120 seconds',
             updated_at = NOW()
         WHERE id = $1`,
        [roomId, nextSingleSet]
      );
      return {
        activatedLotId: null,
        completed: false,
        enteredPoolPreview: true,
        previewSet: nextSingleSet,
      };
    }

    if (remainingPools.length > 0 && options.skipVoting) {
      const targetSet =
        currentSet && remainingPools.some((p) => p.auction_set === currentSet)
          ? currentSet
          : remainingPools[0].auction_set;
      chosenSet = targetSet;
      const pickedRes = await client.query<{ id: string }>(
        `SELECT id FROM room_auction_lots
         WHERE room_id = $1 AND status = 'QUEUED' AND auction_set = $2
         ORDER BY RANDOM()
         LIMIT 1
         FOR UPDATE`,
        [roomId, targetSet]
      );
      chosenLotId = pickedRes.rows[0]?.id || null;
    }
  }

  // Automatic Unsold Accelerated Slot once all regular pools are finished
  if (!chosenLotId && !acceleratedRoundDone && !options.skipUnsoldRound) {
    const unsoldLotsRes = await client.query<{ id: string }>(
      `SELECT id FROM room_auction_lots
       WHERE room_id = $1 AND status = 'UNSOLD'
       ORDER BY RANDOM()`,
      [roomId]
    );
    if (unsoldLotsRes.rows.length > 0) {
      const maxOrderRes = await client.query<{ max_order: number }>(
        'SELECT COALESCE(MAX(lot_order), 0)::int AS max_order FROM room_auction_lots WHERE room_id = $1',
        [roomId]
      );
      let nextOrder = maxOrderRes.rows[0].max_order + 1;
      for (const u of unsoldLotsRes.rows) {
        await client.query(
          `UPDATE room_auction_lots
           SET status = 'QUEUED',
               auction_set = 'ACCELERATED_UNSOLD',
               lot_order = $1,
               current_bid_cr = 0,
               highest_bidder_franchise_code = NULL,
               acquisition_method = NULL,
               winning_franchise_code = NULL,
               final_price_cr = 0,
               sold_at = NULL
           WHERE id = $2`,
          [nextOrder++, u.id]
        );
      }
      await client.query(
        `UPDATE auction_rooms
         SET accelerated_round_done = TRUE,
             status = 'POOL_PREVIEW',
             current_lot_id = NULL,
             current_auction_set = 'ACCELERATED_UNSOLD',
             pool_vote_expires_at = NULL,
             pool_preview_duration_seconds = 120,
             pool_preview_expires_at = NOW() + interval '120 seconds',
             updated_at = NOW()
         WHERE id = $1`,
        [roomId]
      );
      startedUnsoldRound = true;
      return {
        activatedLotId: null,
        completed: false,
        enteredPoolPreview: true,
        previewSet: 'ACCELERATED_UNSOLD',
        startedUnsoldRound,
      };
    }
  }

  if (!chosenLotId) {
    await client.query(
      `UPDATE auction_rooms
       SET status = 'COMPLETED',
           current_lot_id = NULL,
           current_auction_set = NULL,
           pool_vote_expires_at = NULL,
           pool_preview_expires_at = NULL,
           updated_at = NOW()
       WHERE id = $1`,
      [roomId]
    );
    await recordAuctionHistoryForRoom(client, roomId);
    return { activatedLotId: null, completed: true };
  }

  await client.query(
    `UPDATE room_auction_lots
     SET status = 'ACTIVE', timer_expires_at = NOW() + ($2::int * interval '1 second')
     WHERE id = $1`,
    [chosenLotId, timerSeconds]
  );
  await client.query(
    `UPDATE auction_rooms
     SET status = 'LIVE',
         current_lot_id = $2,
         current_auction_set = $3,
         pool_vote_expires_at = NULL,
         pool_preview_expires_at = NULL,
         updated_at = NOW()
     WHERE id = $1`,
    [roomId, chosenLotId, chosenSet]
  );

  return {
    activatedLotId: chosenLotId,
    completed: false,
    switchedSet: chosenSet !== currentSet ? chosenSet : null,
    startedUnsoldRound,
  };
}

export async function startCurrentPreviewPool(roomId: string, hostParticipantId?: string) {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (!room) throw new Error('Room not found.');

    if (hostParticipantId) {
      const host = await client.query(
        "SELECT 1 FROM room_participants WHERE id = $1 AND room_id = $2 AND role = 'HOST'",
        [hostParticipantId, roomId]
      );
      if (host.rowCount === 0) throw new Error('Only host can start pool bidding early.');
    }

    if (room.status !== 'POOL_PREVIEW') {
      return { started: false };
    }

    const config: RoomConfig = room.config_json;
    const out = await activateNextLotInternal(client, roomId, config.timerSeconds, {
      skipVoting: true,
    });
    return { started: true, ...out };
  });
}

async function finalizePoolVotingInternal(client: pg.PoolClient, roomId: string) {
  const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
  const room = roomRes.rows[0];
  if (!room || room.status !== 'POOL_VOTING') return { finalized: false };

  const votedSetRes = await client.query<{ auction_set: string }>(
    `SELECT l.auction_set,
            COUNT(v.participant_id)::int AS vote_count,
            MIN(l.lot_order)::int AS min_order
     FROM room_auction_lots l
     LEFT JOIN room_pool_votes v ON v.room_id = l.room_id AND v.auction_set = l.auction_set
     WHERE l.room_id = $1 AND l.status = 'QUEUED'
     GROUP BY l.auction_set
     ORDER BY vote_count DESC, min_order ASC
     LIMIT 1`,
    [roomId]
  );

  await client.query('DELETE FROM room_pool_votes WHERE room_id = $1', [roomId]);
  const winningSet = votedSetRes.rows[0]?.auction_set || null;
  if (!winningSet) {
    const config: RoomConfig = room.config_json;
    const out = await activateNextLotInternal(client, roomId, config.timerSeconds, { skipVoting: true });
    return { finalized: true, winningSet: null, ...out };
  }

  await client.query(
    `UPDATE auction_rooms
     SET status = 'POOL_PREVIEW',
         current_lot_id = NULL,
         current_auction_set = $2,
         pool_vote_expires_at = NULL,
         pool_preview_duration_seconds = 120,
         pool_preview_expires_at = NOW() + interval '120 seconds',
         updated_at = NOW()
     WHERE id = $1`,
    [roomId, winningSet]
  );

  return { finalized: true, winningSet, durationSeconds: 120 };
}

export async function finalizePoolVoting(roomId: string, hostParticipantId?: string) {
  return withTransaction(async (client) => {
    if (hostParticipantId) {
      const host = await client.query(
        "SELECT 1 FROM room_participants WHERE id = $1 AND room_id = $2 AND role = 'HOST'",
        [hostParticipantId, roomId]
      );
      if (host.rowCount === 0) throw new Error('Only host can finalize the pool vote.');
    }
    return finalizePoolVotingInternal(client, roomId);
  });
}

export async function placeBid(params: {
  roomId: string;
  participantId: string;
  franchiseCode: string;
  bidAmountCr?: number;
  allowCustomAmount?: boolean;
  isAiSystem?: boolean;
}) {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [
      params.roomId,
    ]);
    const room = roomRes.rows[0];
    if (!room) throw new Error('Room not found.');
    if (room.status !== 'LIVE') throw new Error('Auction is not currently live.');
    if (!room.current_lot_id) throw new Error('No active player lot on the auction block.');

    const config: RoomConfig = room.config_json;

    if (!params.isAiSystem) {
      const partRes = await client.query(
        'SELECT * FROM room_participants WHERE id = $1 AND room_id = $2',
        [params.participantId, params.roomId]
      );
      const part = partRes.rows[0];
      if (!part) throw new Error('Participant not found in room.');
      if (part.is_banned) throw new Error('You have been banned from this auction room.');
      if (part.role !== 'HOST' && part.assigned_franchise_code !== params.franchiseCode) {
        throw new Error(`You are not authorized to bid for ${params.franchiseCode}.`);
      }
    }

    const lotRes = await client.query(
      `SELECT l.*, p.is_overseas, p.name AS player_name
       FROM room_auction_lots l
       JOIN players p ON p.id = l.player_id
       WHERE l.id = $1 AND l.room_id = $2
       FOR UPDATE`,
      [room.current_lot_id, params.roomId]
    );
    const lot = lotRes.rows[0];
    if (!lot) throw new Error('Active lot not found.');
    if (lot.status !== 'ACTIVE') {
      throw new Error(`Bidding is closed on this lot (current stage: ${lot.status}).`);
    }

    const rfRes = await client.query(
      'SELECT * FROM room_franchises WHERE room_id = $1 AND franchise_code = $2 FOR UPDATE',
      [params.roomId, params.franchiseCode]
    );
    const rf = rfRes.rows[0];
    if (!rf) throw new Error('Franchise not found in room.');

    const currentBidCr = Number(lot.current_bid_cr);
    const basePriceCr = Number(lot.base_price_cr);
    const nextSuggestedCr =
      lot.highest_bidder_franchise_code === null
        ? basePriceCr
        : toCrores(toLakhs(currentBidCr) + getIncrementLakhs(toLakhs(currentBidCr), config.bidIncrements));

    const targetBidCr = params.bidAmountCr ?? nextSuggestedCr;

    const validation = validateBidForFranchise({
      franchise: {
        franchiseCode: rf.franchise_code,
        remainingPurseCr: Number(rf.remaining_purse_cr),
        squadCount: Number(rf.squad_count),
        overseasCount: Number(rf.overseas_count),
      },
      playerIsOverseas: Boolean(lot.is_overseas),
      bidAmountCr: targetBidCr,
      currentBidCr,
      highestBidderCode: lot.highest_bidder_franchise_code,
      basePriceCr,
      config,
      allowCustomAmount: params.allowCustomAmount,
    });

    if (!validation.ok) {
      throw new Error(validation.error);
    }

    const bidType = lot.highest_bidder_franchise_code === null ? 'OPENING' : 'INCREMENT';
    await client.query(
      `INSERT INTO room_bids (room_id, lot_id, franchise_code, participant_id, bid_amount_cr, bid_type)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        params.roomId,
        lot.id,
        params.franchiseCode,
        params.isAiSystem ? null : params.participantId,
        targetBidCr,
        bidType,
      ]
    );

    await client.query(
      `UPDATE room_auction_lots
       SET current_bid_cr = $1,
           highest_bidder_franchise_code = $2,
           timer_expires_at = NOW() + ($3 || ' seconds')::interval
       WHERE id = $4`,
      [targetBidCr, params.franchiseCode, String(config.timerSeconds), lot.id]
    );

    return {
      lotId: lot.id,
      playerName: lot.player_name,
      franchiseCode: params.franchiseCode,
      bidAmountCr: targetBidCr,
    };
  });
}

async function awardLotToFranchise(
  client: pg.PoolClient,
  roomId: string,
  lot: { id: string; player_id: string; is_overseas: boolean },
  franchiseCode: string,
  finalPriceCr: number,
  method: 'AUCTION' | 'RTM',
  consumeRtm = false
) {
  const rfRes = await client.query(
    'SELECT * FROM room_franchises WHERE room_id = $1 AND franchise_code = $2 FOR UPDATE',
    [roomId, franchiseCode]
  );
  const rf = rfRes.rows[0];
  if (!rf) throw new Error('Winning franchise not found.');

  const newRemaining = toCrores(toLakhs(rf.remaining_purse_cr) - toLakhs(finalPriceCr));
  const newAuctionSpent = toCrores(toLakhs(rf.auction_spent_cr) + toLakhs(finalPriceCr));
  const newRtmRemaining = consumeRtm ? Math.max(0, Number(rf.rtm_cards_remaining) - 1) : Number(rf.rtm_cards_remaining);

  await client.query(
    `UPDATE room_franchises
     SET remaining_purse_cr = $1,
         auction_spent_cr = $2,
         squad_count = squad_count + 1,
         overseas_count = overseas_count + $3,
         rtm_cards_remaining = $4
     WHERE room_id = $5 AND franchise_code = $6`,
    [newRemaining, newAuctionSpent, lot.is_overseas ? 1 : 0, newRtmRemaining, roomId, franchiseCode]
  );

  await client.query(
    `UPDATE room_auction_lots
     SET status = 'SOLD',
         winning_franchise_code = $1,
         final_price_cr = $2,
         acquisition_method = $3,
         timer_expires_at = NULL,
         sold_at = NOW()
     WHERE id = $4`,
    [franchiseCode, finalPriceCr, method, lot.id]
  );
}

export interface LotResolutionEvent {
  type: 'SOLD' | 'UNSOLD' | 'RTM_DECISION' | 'RTM_COUNTER_BID' | 'RTM_FINAL_MATCH' | 'NEXT_LOT';
  lotId: string;
  playerName: string;
  franchiseCode?: string | null;
  finalPriceCr?: number;
  method?: string;
}

export async function resolveExpiredOrHammerLot(
  roomId: string,
  lotId: string,
  hostParticipantId?: string
): Promise<LotResolutionEvent> {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (!room) throw new Error('Room not found.');

    if (hostParticipantId) {
      const host = await client.query(
        "SELECT 1 FROM room_participants WHERE id = $1 AND room_id = $2 AND role = 'HOST'",
        [hostParticipantId, roomId]
      );
      if (host.rowCount === 0) throw new Error('Only host can trigger hammer manually.');
    }

    const lotRes = await client.query(
      `SELECT l.*, p.is_overseas, p.name AS player_name
       FROM room_auction_lots l
       JOIN players p ON p.id = l.player_id
       WHERE l.id = $1 AND l.room_id = $2
       FOR UPDATE`,
      [lotId, roomId]
    );
    const lot = lotRes.rows[0];
    if (!lot) throw new Error('Lot not found.');
    const config: RoomConfig = room.config_json;

    if (lot.status === 'ACTIVE') {
      if (!lot.highest_bidder_franchise_code) {
        await client.query(
          `UPDATE room_auction_lots
           SET status = 'UNSOLD', acquisition_method = 'UNSOLD', timer_expires_at = NULL, sold_at = NOW()
           WHERE id = $1`,
          [lot.id]
        );
        return { type: 'UNSOLD', lotId: lot.id, playerName: lot.player_name };
      }

      // Check RTM eligibility
      const prevCode: string | null = lot.previous_franchise_code;
      if (
        config.rtmEnabled &&
        config.rtmMode !== 'NONE' &&
        prevCode &&
        prevCode !== lot.highest_bidder_franchise_code
      ) {
        const prevRfRes = await client.query(
          'SELECT * FROM room_franchises WHERE room_id = $1 AND franchise_code = $2',
          [roomId, prevCode]
        );
        const prevRf = prevRfRes.rows[0];
        if (prevRf && Number(prevRf.rtm_cards_remaining) > 0) {
          const { maxBidLakhs } = calculateMaxAllowedBidLakhs(
            {
              franchiseCode: prevRf.franchise_code,
              remainingPurseCr: Number(prevRf.remaining_purse_cr),
              squadCount: Number(prevRf.squad_count),
              overseasCount: Number(prevRf.overseas_count),
            },
            config
          );
          const canAfford =
            Number(prevRf.squad_count) < config.maxSquadSize &&
            (!lot.is_overseas || Number(prevRf.overseas_count) < config.maxOverseas) &&
            toLakhs(lot.current_bid_cr) <= maxBidLakhs;

          if (canAfford) {
            await client.query(
              `UPDATE room_auction_lots
               SET status = 'RTM_DECISION',
                   rtm_eligible_franchise_code = $1,
                   timer_expires_at = NOW() + interval '20 seconds'
               WHERE id = $2`,
              [prevCode, lot.id]
            );
            return {
              type: 'RTM_DECISION',
              lotId: lot.id,
              playerName: lot.player_name,
              franchiseCode: prevCode,
              finalPriceCr: Number(lot.current_bid_cr),
            };
          }
        }
      }

      await awardLotToFranchise(
        client,
        roomId,
        lot,
        lot.highest_bidder_franchise_code,
        Number(lot.current_bid_cr),
        'AUCTION',
        false
      );
      return {
        type: 'SOLD',
        lotId: lot.id,
        playerName: lot.player_name,
        franchiseCode: lot.highest_bidder_franchise_code,
        finalPriceCr: Number(lot.current_bid_cr),
        method: 'AUCTION',
      };
    }

    // Timeout during RTM_DECISION -> declines RTM
    if (lot.status === 'RTM_DECISION') {
      await awardLotToFranchise(
        client,
        roomId,
        lot,
        lot.highest_bidder_franchise_code,
        Number(lot.current_bid_cr),
        'AUCTION',
        false
      );
      return {
        type: 'SOLD',
        lotId: lot.id,
        playerName: lot.player_name,
        franchiseCode: lot.highest_bidder_franchise_code,
        finalPriceCr: Number(lot.current_bid_cr),
        method: 'AUCTION',
      };
    }

    // Timeout during RTM_COUNTER_BID -> highest bidder keeps current bid, moves to RTM_FINAL_MATCH
    if (lot.status === 'RTM_COUNTER_BID') {
      await client.query(
        `UPDATE room_auction_lots
         SET status = 'RTM_FINAL_MATCH',
             rtm_counter_bid_cr = current_bid_cr,
             timer_expires_at = NOW() + interval '20 seconds'
         WHERE id = $1`,
        [lot.id]
      );
      return {
        type: 'RTM_FINAL_MATCH',
        lotId: lot.id,
        playerName: lot.player_name,
        franchiseCode: lot.rtm_eligible_franchise_code,
        finalPriceCr: Number(lot.current_bid_cr),
      };
    }

    // Timeout during RTM_FINAL_MATCH -> RTM franchise walks away, highest bidder wins at counter bid
    if (lot.status === 'RTM_FINAL_MATCH') {
      const price = Number(lot.rtm_counter_bid_cr ?? lot.current_bid_cr);
      await awardLotToFranchise(
        client,
        roomId,
        lot,
        lot.highest_bidder_franchise_code,
        price,
        'AUCTION',
        false
      );
      return {
        type: 'SOLD',
        lotId: lot.id,
        playerName: lot.player_name,
        franchiseCode: lot.highest_bidder_franchise_code,
        finalPriceCr: price,
        method: 'AUCTION',
      };
    }

    throw new Error(`Lot is already ${lot.status}`);
  });
}

async function verifyFranchiseActor(
  client: pg.PoolClient,
  roomId: string,
  participantId: string,
  franchiseCode: string
) {
  const partRes = await client.query(
    'SELECT * FROM room_participants WHERE id = $1 AND room_id = $2',
    [participantId, roomId]
  );
  const part = partRes.rows[0];
  if (!part) throw new Error('Participant not found.');
  if (part.is_banned) throw new Error('You have been banned from this auction room.');
  if (part.role !== 'HOST' && part.assigned_franchise_code !== franchiseCode) {
    throw new Error(`Only ${franchiseCode} owner or the Host can perform this action.`);
  }
  return part;
}

export async function handleRtmDecision(
  roomId: string,
  participantId: string,
  franchiseCode: string,
  invokeRtm: boolean
): Promise<LotResolutionEvent> {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (!room || !room.current_lot_id) throw new Error('No active lot.');
    const config: RoomConfig = room.config_json;

    const lotRes = await client.query(
      `SELECT l.*, p.is_overseas, p.name AS player_name
       FROM room_auction_lots l JOIN players p ON p.id = l.player_id
       WHERE l.id = $1 FOR UPDATE`,
      [room.current_lot_id]
    );
    const lot = lotRes.rows[0];
    if (!lot || lot.status !== 'RTM_DECISION') throw new Error('Lot is not awaiting RTM decision.');
    if (lot.rtm_eligible_franchise_code !== franchiseCode) {
      throw new Error(`Only ${lot.rtm_eligible_franchise_code} holds RTM rights for this player.`);
    }

    await verifyFranchiseActor(client, roomId, participantId, franchiseCode);

    if (!invokeRtm) {
      await client.query(
        `INSERT INTO room_bids (room_id, lot_id, franchise_code, participant_id, bid_amount_cr, bid_type)
         VALUES ($1,$2,$3,$4,$5,'RTM_DECLINE')`,
        [roomId, lot.id, franchiseCode, participantId, Number(lot.current_bid_cr)]
      );
      await awardLotToFranchise(
        client,
        roomId,
        lot,
        lot.highest_bidder_franchise_code,
        Number(lot.current_bid_cr),
        'AUCTION',
        false
      );
      return {
        type: 'SOLD',
        lotId: lot.id,
        playerName: lot.player_name,
        franchiseCode: lot.highest_bidder_franchise_code,
        finalPriceCr: Number(lot.current_bid_cr),
        method: 'AUCTION',
      };
    }

    await client.query(
      `INSERT INTO room_bids (room_id, lot_id, franchise_code, participant_id, bid_amount_cr, bid_type)
       VALUES ($1,$2,$3,$4,$5,'RTM_INVOKE')`,
      [roomId, lot.id, franchiseCode, participantId, Number(lot.current_bid_cr)]
    );

    if (config.rtmMode === 'CLASSIC_MATCH') {
      await awardLotToFranchise(
        client,
        roomId,
        lot,
        franchiseCode,
        Number(lot.current_bid_cr),
        'RTM',
        true
      );
      return {
        type: 'SOLD',
        lotId: lot.id,
        playerName: lot.player_name,
        franchiseCode,
        finalPriceCr: Number(lot.current_bid_cr),
        method: 'RTM',
      };
    }

    // IPL_2025_HIKE: Highest bidder gets one final opportunity to raise their bid
    await client.query(
      `UPDATE room_auction_lots
       SET status = 'RTM_COUNTER_BID',
           rtm_invoked = TRUE,
           rtm_counter_bid_cr = current_bid_cr,
           timer_expires_at = NOW() + interval '20 seconds'
       WHERE id = $1`,
      [lot.id]
    );

    return {
      type: 'RTM_COUNTER_BID',
      lotId: lot.id,
      playerName: lot.player_name,
      franchiseCode: lot.highest_bidder_franchise_code,
      finalPriceCr: Number(lot.current_bid_cr),
    };
  });
}

export async function handleRtmCounterBid(
  roomId: string,
  participantId: string,
  franchiseCode: string,
  raisedBidCr: number | null
): Promise<LotResolutionEvent> {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (!room || !room.current_lot_id) throw new Error('No active lot.');
    const config: RoomConfig = room.config_json;

    const lotRes = await client.query(
      `SELECT l.*, p.is_overseas, p.name AS player_name
       FROM room_auction_lots l JOIN players p ON p.id = l.player_id
       WHERE l.id = $1 FOR UPDATE`,
      [room.current_lot_id]
    );
    const lot = lotRes.rows[0];
    if (!lot || lot.status !== 'RTM_COUNTER_BID') {
      throw new Error('Lot is not awaiting RTM counter-bid hike.');
    }
    if (lot.highest_bidder_franchise_code !== franchiseCode) {
      throw new Error(`Only ${lot.highest_bidder_franchise_code} can raise the bid.`);
    }

    await verifyFranchiseActor(client, roomId, participantId, franchiseCode);

    let finalCounterCr = Number(lot.current_bid_cr);
    if (raisedBidCr !== null && toLakhs(raisedBidCr) > toLakhs(lot.current_bid_cr)) {
      const rfRes = await client.query(
        'SELECT * FROM room_franchises WHERE room_id = $1 AND franchise_code = $2 FOR UPDATE',
        [roomId, franchiseCode]
      );
      const rf = rfRes.rows[0];
      const v = validateBidForFranchise({
        franchise: {
          franchiseCode: rf.franchise_code,
          remainingPurseCr: Number(rf.remaining_purse_cr),
          squadCount: Number(rf.squad_count),
          overseasCount: Number(rf.overseas_count),
        },
        playerIsOverseas: Boolean(lot.is_overseas),
        bidAmountCr: raisedBidCr,
        currentBidCr: Number(lot.current_bid_cr),
        highestBidderCode: null, // allow counter hike validation
        basePriceCr: Number(lot.current_bid_cr),
        config,
        allowCustomAmount: true,
      });
      if (!v.ok) throw new Error(v.error);
      finalCounterCr = Number(raisedBidCr.toFixed(2));

      await client.query(
        `INSERT INTO room_bids (room_id, lot_id, franchise_code, participant_id, bid_amount_cr, bid_type)
         VALUES ($1,$2,$3,$4,$5,'RTM_HIKE')`,
        [roomId, lot.id, franchiseCode, participantId, finalCounterCr]
      );
    }

    // Check if RTM franchise can still afford finalCounterCr
    const rtmRfRes = await client.query(
      'SELECT * FROM room_franchises WHERE room_id = $1 AND franchise_code = $2',
      [roomId, lot.rtm_eligible_franchise_code]
    );
    const rtmRf = rtmRfRes.rows[0];
    const { maxBidLakhs } = calculateMaxAllowedBidLakhs(
      {
        franchiseCode: rtmRf.franchise_code,
        remainingPurseCr: Number(rtmRf.remaining_purse_cr),
        squadCount: Number(rtmRf.squad_count),
        overseasCount: Number(rtmRf.overseas_count),
      },
      config
    );

    if (toLakhs(finalCounterCr) > maxBidLakhs) {
      // RTM franchise priced out! Award immediately to highest bidder
      await client.query(
        'UPDATE room_auction_lots SET rtm_counter_bid_cr = $1 WHERE id = $2',
        [finalCounterCr, lot.id]
      );
      await awardLotToFranchise(
        client,
        roomId,
        lot,
        lot.highest_bidder_franchise_code,
        finalCounterCr,
        'AUCTION',
        false
      );
      return {
        type: 'SOLD',
        lotId: lot.id,
        playerName: lot.player_name,
        franchiseCode: lot.highest_bidder_franchise_code,
        finalPriceCr: finalCounterCr,
        method: 'AUCTION',
      };
    }

    await client.query(
      `UPDATE room_auction_lots
       SET status = 'RTM_FINAL_MATCH',
           rtm_counter_bid_cr = $1,
           timer_expires_at = NOW() + interval '20 seconds'
       WHERE id = $2`,
      [finalCounterCr, lot.id]
    );

    return {
      type: 'RTM_FINAL_MATCH',
      lotId: lot.id,
      playerName: lot.player_name,
      franchiseCode: lot.rtm_eligible_franchise_code,
      finalPriceCr: finalCounterCr,
    };
  });
}

export async function handleRtmFinalMatch(
  roomId: string,
  participantId: string,
  franchiseCode: string,
  acceptMatch: boolean
): Promise<LotResolutionEvent> {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (!room || !room.current_lot_id) throw new Error('No active lot.');
    const config: RoomConfig = room.config_json;

    const lotRes = await client.query(
      `SELECT l.*, p.is_overseas, p.name AS player_name
       FROM room_auction_lots l JOIN players p ON p.id = l.player_id
       WHERE l.id = $1 FOR UPDATE`,
      [room.current_lot_id]
    );
    const lot = lotRes.rows[0];
    if (!lot || lot.status !== 'RTM_FINAL_MATCH') {
      throw new Error('Lot is not awaiting final RTM match decision.');
    }
    if (lot.rtm_eligible_franchise_code !== franchiseCode) {
      throw new Error(`Only ${lot.rtm_eligible_franchise_code} can match this RTM bid.`);
    }

    await verifyFranchiseActor(client, roomId, participantId, franchiseCode);
    const finalPriceCr = Number(lot.rtm_counter_bid_cr ?? lot.current_bid_cr);

    if (acceptMatch) {
      const rfRes = await client.query(
        'SELECT * FROM room_franchises WHERE room_id = $1 AND franchise_code = $2 FOR UPDATE',
        [roomId, franchiseCode]
      );
      const rf = rfRes.rows[0];
      const { maxBidLakhs } = calculateMaxAllowedBidLakhs(
        {
          franchiseCode: rf.franchise_code,
          remainingPurseCr: Number(rf.remaining_purse_cr),
          squadCount: Number(rf.squad_count),
          overseasCount: Number(rf.overseas_count),
        },
        config
      );
      if (toLakhs(finalPriceCr) > maxBidLakhs) {
        throw new Error('Insufficient legal purse to match the raised RTM bid.');
      }

      await client.query(
        `INSERT INTO room_bids (room_id, lot_id, franchise_code, participant_id, bid_amount_cr, bid_type)
         VALUES ($1,$2,$3,$4,$5,'RTM_MATCH')`,
        [roomId, lot.id, franchiseCode, participantId, finalPriceCr]
      );
      await awardLotToFranchise(client, roomId, lot, franchiseCode, finalPriceCr, 'RTM', true);
      return {
        type: 'SOLD',
        lotId: lot.id,
        playerName: lot.player_name,
        franchiseCode,
        finalPriceCr,
        method: 'RTM',
      };
    }

    await client.query(
      `INSERT INTO room_bids (room_id, lot_id, franchise_code, participant_id, bid_amount_cr, bid_type)
       VALUES ($1,$2,$3,$4,$5,'RTM_DECLINE')`,
      [roomId, lot.id, franchiseCode, participantId, finalPriceCr]
    );
    await awardLotToFranchise(
      client,
      roomId,
      lot,
      lot.highest_bidder_franchise_code,
      finalPriceCr,
      'AUCTION',
      false
    );
    return {
      type: 'SOLD',
      lotId: lot.id,
      playerName: lot.player_name,
      franchiseCode: lot.highest_bidder_franchise_code,
      finalPriceCr,
      method: 'AUCTION',
    };
  });
}

export async function advanceToNextLot(roomId: string, hostParticipantId?: string) {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (!room) throw new Error('Room not found.');

    if (hostParticipantId) {
      const host = await client.query(
        "SELECT 1 FROM room_participants WHERE id = $1 AND room_id = $2 AND role = 'HOST'",
        [hostParticipantId, roomId]
      );
      if (host.rowCount === 0) throw new Error('Only host can advance to next player.');
    }

    const config: RoomConfig = room.config_json;
    return activateNextLotInternal(client, roomId, config.timerSeconds);
  });
}

export async function togglePauseRoom(roomId: string, hostParticipantId: string, pause: boolean) {
  return withTransaction(async (client) => {
    const host = await client.query(
      "SELECT 1 FROM room_participants WHERE id = $1 AND room_id = $2 AND role = 'HOST'",
      [hostParticipantId, roomId]
    );
    if (host.rowCount === 0) throw new Error('Only host can pause or resume the auction.');

    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (!room) throw new Error('Room not found.');

    if (pause) {
      await client.query("UPDATE auction_rooms SET status = 'PAUSED', updated_at = NOW() WHERE id = $1", [
        roomId,
      ]);
      await client.query(
        'UPDATE room_auction_lots SET timer_expires_at = NULL WHERE id = $1',
        [room.current_lot_id]
      );
    } else {
      const config: RoomConfig = room.config_json;
      await client.query("UPDATE auction_rooms SET status = 'LIVE', updated_at = NOW() WHERE id = $1", [
        roomId,
      ]);
      if (room.current_lot_id) {
        await client.query(
          `UPDATE room_auction_lots SET timer_expires_at = NOW() + ($2 || ' seconds')::interval WHERE id = $1`,
          [room.current_lot_id, String(config.timerSeconds)]
        );
      }
    }
  });
}

export async function requeueUnsoldPlayers(
  roomId: string,
  hostParticipantId: string,
  playerIds?: string[]
) {
  return withTransaction(async (client) => {
    const host = await client.query(
      "SELECT 1 FROM room_participants WHERE id = $1 AND room_id = $2 AND role = 'HOST'",
      [hostParticipantId, roomId]
    );
    if (host.rowCount === 0) throw new Error('Only host can re-queue unsold players.');

    const maxOrderRes = await client.query<{ max_order: number }>(
      'SELECT COALESCE(MAX(lot_order), 0)::int AS max_order FROM room_auction_lots WHERE room_id = $1',
      [roomId]
    );
    let order = maxOrderRes.rows[0].max_order + 1;

    const unsoldRes = await client.query<{ id: string }>(
      `SELECT id FROM room_auction_lots
       WHERE room_id = $1 AND status = 'UNSOLD'
       ${playerIds?.length ? 'AND player_id = ANY($2::uuid[])' : ''}
       ORDER BY lot_order ASC`,
      playerIds?.length ? [roomId, playerIds] : [roomId]
    );

    for (const lot of unsoldRes.rows) {
      await client.query(
        `UPDATE room_auction_lots
         SET status = 'QUEUED', lot_order = $1, current_bid_cr = 0,
             highest_bidder_franchise_code = NULL, acquisition_method = NULL,
             winning_franchise_code = NULL, final_price_cr = 0, sold_at = NULL
         WHERE id = $2`,
        [order++, lot.id]
      );
    }

    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (room && room.status === 'COMPLETED' && unsoldRes.rows.length > 0) {
      await activateNextLotInternal(client, roomId, room.config_json.timerSeconds);
    }

    return { requeuedCount: unsoldRes.rows.length };
  });
}

export async function getRoomSnapshot(roomCodeOrId: string) {
  const isUuid = /^[0-9a-f-]{36}$/i.test(roomCodeOrId);
  const roomRes = await pool.query(
    `SELECT * FROM auction_rooms WHERE ${isUuid ? 'id = $1' : 'room_code = $1'}`,
    [isUuid ? roomCodeOrId : roomCodeOrId.trim().toUpperCase()]
  );
  const room = roomRes.rows[0];
  if (!room) return null;

  const config: RoomConfig = room.config_json;

  const [participantsRes, franchisesRes, retentionsRes, activeLotRes, countsRes, recentSoldRes, unsoldRes] =
    await Promise.all([
      pool.query(
        `SELECT id, display_name, role, assigned_franchise_code, is_connected, is_banned, last_seen_at
         FROM room_participants WHERE room_id = $1 ORDER BY created_at ASC`,
        [room.id]
      ),
      pool.query(
        `SELECT rf.*, f.name, f.short_name, f.primary_color, f.secondary_color, f.accent_color, f.city, f.titles_won
         FROM room_franchises rf
         JOIN franchises f ON f.code = rf.franchise_code
         WHERE rf.room_id = $1
         ORDER BY f.code ASC`,
        [room.id]
      ),
      pool.query(
        `SELECT rr.*, p.name, p.nationality, p.is_overseas, p.playing_role, p.photo_url, p.batting_style, p.bowling_style, p.stats_json
         FROM room_retentions rr
         JOIN players p ON p.id = rr.player_id
         WHERE rr.room_id = $1
         ORDER BY rr.franchise_code, rr.slot_number`,
        [room.id]
      ),
      room.current_lot_id
        ? pool.query(
            `SELECT l.*, p.name, p.slug, p.nationality, p.is_overseas, p.playing_role,
                    p.batting_style, p.bowling_style, p.is_capped, p.photo_url, p.stats_json,
                    p.source_name, p.source_url, p.last_updated
             FROM room_auction_lots l
             JOIN players p ON p.id = l.player_id
             WHERE l.id = $1`,
            [room.current_lot_id]
          )
        : Promise.resolve({ rows: [] }),
      pool.query(
        `SELECT status, COUNT(*)::int AS count FROM room_auction_lots WHERE room_id = $1 GROUP BY status`,
        [room.id]
      ),
      pool.query(
        `SELECT l.*, p.name, p.nationality, p.is_overseas, p.playing_role, p.is_capped, p.photo_url, p.stats_json
         FROM room_auction_lots l
         JOIN players p ON p.id = l.player_id
         WHERE l.room_id = $1 AND l.status = 'SOLD'
         ORDER BY l.sold_at DESC`,
        [room.id]
      ),
      pool.query(
        `SELECT l.*, p.name, p.nationality, p.is_overseas, p.playing_role, p.is_capped
         FROM room_auction_lots l
         JOIN players p ON p.id = l.player_id
         WHERE l.room_id = $1 AND l.status = 'UNSOLD'
         ORDER BY l.lot_order ASC`,
        [room.id]
      ),
    ]);

  let activeLot = activeLotRes.rows[0] || null;
  let activeLotBids: unknown[] = [];
  let activeLotHistory: unknown[] = [];

  if (activeLot) {
    const [bidsRes, histRes] = await Promise.all([
      pool.query(
        `SELECT b.*, rp.display_name
         FROM room_bids b
         LEFT JOIN room_participants rp ON rp.id = b.participant_id
         WHERE b.lot_id = $1
         ORDER BY b.created_at DESC LIMIT 30`,
        [activeLot.id]
      ),
      pool.query(
        `SELECT * FROM historical_auction_records WHERE player_id = $1 ORDER BY season_year DESC`,
        [activeLot.player_id]
      ),
    ]);
    activeLotBids = bidsRes.rows;
    activeLotHistory = histRes.rows;

    const currentBidCr = Number(activeLot.current_bid_cr);
    const nextBidCr =
      activeLot.highest_bidder_franchise_code === null
        ? Number(activeLot.base_price_cr)
        : toCrores(toLakhs(currentBidCr) + getIncrementLakhs(toLakhs(currentBidCr), config.bidIncrements));
    activeLot = {
      ...activeLot,
      current_bid_cr: currentBidCr,
      base_price_cr: Number(activeLot.base_price_cr),
      rtm_counter_bid_cr: activeLot.rtm_counter_bid_cr ? Number(activeLot.rtm_counter_bid_cr) : null,
      next_bid_cr: nextBidCr,
      bids: activeLotBids,
      history: activeLotHistory,
    };
  }

  const franchises = franchisesRes.rows.map((rf) => {
    const { maxBidLakhs, reservedLakhs, remainingMandatorySlots } = calculateMaxAllowedBidLakhs(
      {
        franchiseCode: rf.franchise_code,
        remainingPurseCr: Number(rf.remaining_purse_cr),
        squadCount: Number(rf.squad_count),
        overseasCount: Number(rf.overseas_count),
      },
      config
    );
    return {
      ...rf,
      total_purse_cr: Number(rf.total_purse_cr),
      remaining_purse_cr: Number(rf.remaining_purse_cr),
      retention_spent_cr: Number(rf.retention_spent_cr),
      auction_spent_cr: Number(rf.auction_spent_cr),
      max_allowed_bid_cr: toCrores(maxBidLakhs),
      reserved_budget_cr: toCrores(reservedLakhs),
      remaining_mandatory_slots: remainingMandatorySlots,
      open_slots: Math.max(0, config.maxSquadSize - Number(rf.squad_count)),
      open_overseas_slots: Math.max(0, config.maxOverseas - Number(rf.overseas_count)),
    };
  });

  // Also fetch upcoming queued lots, trades, trade end votes, pool votes, nominations, Playing XIs, and chat
  const [
    queueRes,
    tradesRes,
    tradeEndVotesRes,
    poolSetsRes,
    poolVotesRes,
    nominationsRes,
    nominationCandidatesRes,
    playingXisRes,
    chatRes,
    poolPreviewRes,
    judiciaryCasesRes,
  ] = await Promise.all([
    pool.query(
      `SELECT l.id, l.lot_order, l.auction_set, l.base_price_cr, l.previous_franchise_code,
              p.id AS player_id, p.name, p.nationality, p.is_overseas, p.playing_role, p.is_capped
       FROM room_auction_lots l
       JOIN players p ON p.id = l.player_id
       WHERE l.room_id = $1 AND l.status = 'QUEUED'
       ORDER BY (CASE WHEN l.auction_set = $2 THEN 0 ELSE 1 END), l.lot_order ASC
       LIMIT 12`,
      [room.id, room.current_auction_set || '']
    ),
    pool.query(
      `SELECT t.*,
              op.name AS offered_player_name, op.playing_role AS offered_player_role, op.is_overseas AS offered_player_overseas,
              rp.name AS requested_player_name, rp.playing_role AS requested_player_role, rp.is_overseas AS requested_player_overseas
       FROM room_trades t
       LEFT JOIN players op ON op.id = t.offered_player_id
       JOIN players rp ON rp.id = t.requested_player_id
       WHERE t.room_id = $1
       ORDER BY t.created_at DESC LIMIT 30`,
      [room.id]
    ),
    pool.query(
      `SELECT participant_id FROM room_trade_end_votes WHERE room_id = $1`,
      [room.id]
    ),
    pool.query(
      `SELECT l.auction_set, COUNT(*)::int AS remaining_count, MIN(l.lot_order)::int AS min_order
       FROM room_auction_lots l
       WHERE l.room_id = $1 AND l.status = 'QUEUED'
       GROUP BY l.auction_set
       ORDER BY min_order ASC`,
      [room.id]
    ),
    pool.query(
      `SELECT v.participant_id, v.auction_set, p.display_name
       FROM room_pool_votes v
       JOIN room_participants p ON p.id = v.participant_id
       WHERE v.room_id = $1`,
      [room.id]
    ),
    pool.query(
      `SELECT n.*, p.name, p.nationality, p.is_overseas, p.playing_role, p.is_capped
       FROM room_nominations n
       JOIN players p ON p.id = n.player_id
       WHERE n.room_id = $1 AND n.nomination_round = $2
       ORDER BY n.created_at ASC`,
      [room.id, room.nomination_round || 0]
    ),
    room.status === 'NOMINATIONS' || room.status === 'NOMINATION_READY'
      ? pool.query(
          `SELECT l.player_id, l.base_price_cr, l.auction_set, l.status AS lot_status,
                  p.name, p.nationality, p.is_overseas, p.playing_role, p.is_capped
           FROM room_auction_lots l
           JOIN players p ON p.id = l.player_id
           WHERE l.room_id = $1 AND l.status IN ('QUEUED', 'UNSOLD')
           ORDER BY l.lot_order ASC`,
          [room.id]
        )
      : Promise.resolve({ rows: [] }),
    pool.query(`SELECT * FROM room_playing_xis WHERE room_id = $1`, [room.id]),
    pool.query(
      `SELECT * FROM (
         SELECT * FROM room_chat_messages WHERE room_id = $1 ORDER BY created_at DESC LIMIT 60
       ) sub ORDER BY created_at ASC`,
      [room.id]
    ),
    room.status === 'POOL_PREVIEW' && room.current_auction_set
      ? pool.query(
          `SELECT l.id AS lot_id, l.player_id, l.base_price_cr, l.auction_set, l.previous_franchise_code,
                  p.name, p.nationality, p.is_overseas, p.playing_role, p.is_capped, p.photo_url
           FROM room_auction_lots l
           JOIN players p ON p.id = l.player_id
           WHERE l.room_id = $1 AND l.status = 'QUEUED' AND l.auction_set = $2
           ORDER BY p.name ASC`,
          [room.id, room.current_auction_set]
        )
      : Promise.resolve({ rows: [] }),
    pool.query(
      `SELECT * FROM room_judiciary_cases
       WHERE room_id = $1
       ORDER BY created_at DESC
       LIMIT 10`,
      [room.id]
    ),
  ]);

  let activeJudiciaryCase: Record<string, unknown> | null = null;
  const openCase = judiciaryCasesRes.rows.find(
    (c) => c.status === 'HOST_REPORT' || c.status === 'VOTING'
  );
  if (openCase) {
    const jVotesRes = await pool.query<{
      participant_id: string;
      vote: 'SUPPORT' | 'OPPOSE';
      display_name: string;
    }>(
      `SELECT jv.participant_id, jv.vote, rp.display_name
       FROM room_judiciary_votes jv
       JOIN room_participants rp ON rp.id = jv.participant_id
       WHERE jv.case_id = $1`,
      [openCase.id]
    );
    const supportCount = jVotesRes.rows.filter((v) => v.vote === 'SUPPORT').length;
    const opposeCount = jVotesRes.rows.filter((v) => v.vote === 'OPPOSE').length;
    const eligibleVotersCount = participantsRes.rows.filter(
      (p) =>
        p.is_connected &&
        !p.is_banned &&
        p.id !== openCase.initiated_by_participant_id &&
        p.id !== openCase.target_participant_id
    ).length;

    activeJudiciaryCase = {
      ...openCase,
      votes: jVotesRes.rows,
      supportCount,
      opposeCount,
      eligibleVotersCount,
    };
  }

  // Build roster & analyze all 10 franchises (Whole Squad Rating + Playing XI Rating + Combined Rank)
  const rosterByFranchise = new Map<string, RosterPlayerForAnalysis[]>();
  for (const r of retentionsRes.rows) {
    const arr = rosterByFranchise.get(r.franchise_code) || [];
    arr.push({
      playerId: r.player_id,
      name: r.name,
      nationality: r.nationality,
      isOverseas: Boolean(r.is_overseas),
      playingRole: r.playing_role,
      isCapped: Boolean(r.is_capped),
      priceCr: Number(r.deduction_cr),
      acquisitionMethod: 'RETAINED',
      statsJson: r.stats_json,
    });
    rosterByFranchise.set(r.franchise_code, arr);
  }
  for (const s of recentSoldRes.rows) {
    if (!s.winning_franchise_code) continue;
    const arr = rosterByFranchise.get(s.winning_franchise_code) || [];
    arr.push({
      playerId: s.player_id,
      name: s.name,
      nationality: s.nationality,
      isOverseas: Boolean(s.is_overseas),
      playingRole: s.playing_role,
      isCapped: Boolean(s.is_capped),
      priceCr: Number(s.final_price_cr),
      acquisitionMethod: s.acquisition_method,
      statsJson: s.stats_json,
    });
    rosterByFranchise.set(s.winning_franchise_code, arr);
  }

  const savedXiByFranchise = new Map<
    string,
    { playerIds: string[]; captainPlayerId: string | null; mode: 'MANUAL' | 'AI' }
  >();
  for (const row of playingXisRes.rows) {
    savedXiByFranchise.set(row.franchise_code, {
      playerIds: row.player_ids || [],
      captainPlayerId: row.captain_player_id || null,
      mode: row.selection_mode,
    });
  }

  const teamAnalysis = analyzeAllFranchises({
    franchises,
    rosterByFranchise,
    savedXiByFranchise,
    minSquadSize: config.minSquadSize,
    maxSquadSize: config.maxSquadSize,
  });

  const countsByStatus: Record<string, number> = {};
  for (const row of countsRes.rows) {
    countsByStatus[row.status] = row.count;
  }

  const eligibleTradeVoters = participantsRes.rows.filter(
    (p) => p.is_connected && (p.assigned_franchise_code !== null || p.role === 'HOST')
  );
  const totalEligibleTradeVoters = Math.max(1, eligibleTradeVoters.length);
  const tradeMajorityNeeded = Math.floor(totalEligibleTradeVoters / 2) + 1;
  const votedEndIds = tradeEndVotesRes.rows.map((r) => r.participant_id);

  const availableSets = poolSetsRes.rows.map((s) => {
    const voters = poolVotesRes.rows.filter((v) => v.auction_set === s.auction_set);
    return {
      auctionSet: s.auction_set as string,
      remainingCount: s.remaining_count as number,
      votes: voters.length,
      voterNames: voters.map((v) => v.display_name as string),
    };
  });

  const connectedMembers = participantsRes.rows.filter((p) => p.is_connected);
  const membersWithTeam = connectedMembers.filter((p) => p.assigned_franchise_code !== null).length;
  const assignedCodes = Array.from(
    new Set(participantsRes.rows.map((p) => p.assigned_franchise_code).filter(Boolean) as string[])
  );
  const lockedAssignedCount = franchises.filter(
    (f) => assignedCodes.includes(f.franchise_code) && f.retention_locked
  ).length;

  return {
    room: {
      id: room.id,
      room_code: room.room_code,
      title: room.title,
      host_participant_id: room.host_participant_id,
      auction_type: room.auction_type,
      season_year: room.season_year,
      rules_mode: room.rules_mode,
      config,
      status: room.status,
      current_lot_id: room.current_lot_id,
      current_auction_set: room.current_auction_set,
      retention_expires_at: room.retention_expires_at,
      retention_duration_seconds: room.retention_duration_seconds,
      trade_expires_at: room.trade_expires_at,
      trade_duration_seconds: room.trade_duration_seconds,
      nomination_expires_at: room.nomination_expires_at,
      nomination_duration_seconds: room.nomination_duration_seconds,
      nomination_round: room.nomination_round,
      pool_vote_expires_at: room.pool_vote_expires_at,
      pool_preview_expires_at: room.pool_preview_expires_at,
      pool_preview_duration_seconds: room.pool_preview_duration_seconds || 120,
      auction_round_number: room.auction_round_number || 1,
      judiciary_previous_status: room.judiciary_previous_status || null,
      accelerated_round_done: room.accelerated_round_done,
      created_at: room.created_at,
    },
    readiness: {
      connectedCount: connectedMembers.length,
      membersWithTeam,
      allTeamsSelected: connectedMembers.length > 0 && membersWithTeam === connectedMembers.length,
      assignedFranchisesCount: assignedCodes.length,
      lockedRetentionsCount: lockedAssignedCount,
      allRetentionsSubmitted: assignedCodes.length > 0 && lockedAssignedCount === assignedCodes.length,
      submittedNominationsCount: franchises.filter(
        (f) => assignedCodes.includes(f.franchise_code) && f.nomination_submitted
      ).length,
      allNominationsSubmitted:
        assignedCodes.length > 0 &&
        franchises
          .filter((f) => assignedCodes.includes(f.franchise_code))
          .every((f) => Boolean(f.nomination_submitted)),
    },
    participants: participantsRes.rows,
    franchises,
    retentions: retentionsRes.rows.map((r) => ({
      ...r,
      deduction_cr: Number(r.deduction_cr),
      actual_salary_cr: Number(r.actual_salary_cr),
    })),
    soldLots: recentSoldRes.rows.map((l) => ({
      ...l,
      base_price_cr: Number(l.base_price_cr),
      final_price_cr: Number(l.final_price_cr),
    })),
    unsoldLots: unsoldRes.rows.map((l) => ({
      ...l,
      base_price_cr: Number(l.base_price_cr),
    })),
    upcomingLots: queueRes.rows.map((l) => ({
      ...l,
      base_price_cr: Number(l.base_price_cr),
    })),
    trades: tradesRes.rows.map((t) => ({
      ...t,
      cash_adjustment_cr: Number(t.cash_adjustment_cr),
    })),
    tradeEndVotes: {
      votedParticipantIds: votedEndIds,
      votesCount: votedEndIds.length,
      totalEligible: totalEligibleTradeVoters,
      majorityNeeded: tradeMajorityNeeded,
    },
    poolVotes: {
      currentSet: room.current_auction_set,
      availableSets,
      votesByParticipant: poolVotesRes.rows,
    },
    poolPreview: {
      auctionSet: room.current_auction_set,
      players: poolPreviewRes.rows.map((p) => ({
        ...p,
        base_price_cr: Number(p.base_price_cr),
      })),
    },
    judiciary: {
      activeCase: activeJudiciaryCase,
      recentCases: judiciaryCasesRes.rows,
    },
    nominations: {
      round: room.nomination_round || 0,
      items: nominationsRes.rows,
      candidates: nominationCandidatesRes.rows.map((c) => ({
        ...c,
        base_price_cr: Number(c.base_price_cr),
      })),
    },
    playingXis: playingXisRes.rows,
    teamAnalysis,
    chatMessages: chatRes.rows,
    activeLot,
    counts: countsByStatus,
    serverTime: new Date().toISOString(),
  };
}

// ======================== PLAYER TRADING ENGINE ========================

export async function startTradeWindow(
  roomId: string,
  hostParticipantId: string,
  durationSeconds?: number
) {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (!room) throw new Error('Room not found.');

    const host = await client.query(
      "SELECT 1 FROM room_participants WHERE id = $1 AND room_id = $2 AND role = 'HOST'",
      [hostParticipantId, roomId]
    );
    if (host.rowCount === 0) throw new Error('Only host can open the Trade Window.');

    if (room.status === 'LIVE' || room.status === 'COMPLETED') {
      throw new Error('Cannot open Trade Window after live auction has started.');
    }

    return openTradeWindowInternal(client, roomId, durationSeconds || 300);
  });
}

export async function endTradeWindow(roomId: string, hostParticipantId?: string) {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (!room) throw new Error('Room not found.');

    if (hostParticipantId) {
      const host = await client.query(
        "SELECT 1 FROM room_participants WHERE id = $1 AND room_id = $2 AND role = 'HOST'",
        [hostParticipantId, roomId]
      );
      if (host.rowCount === 0) throw new Error('Only host can end the Trade Window.');
    }

    if (room.status !== 'TRADING') return { ended: false };

    await client.query(
      "UPDATE room_trades SET status = 'CANCELLED', resolved_at = NOW() WHERE room_id = $1 AND status = 'PENDING'",
      [roomId]
    );
    await client.query('DELETE FROM room_trade_end_votes WHERE room_id = $1', [roomId]);
    await client.query(
      `UPDATE auction_rooms
       SET status = 'READY_TO_START', trade_expires_at = NULL, updated_at = NOW()
       WHERE id = $1`,
      [roomId]
    );
    return { ended: true };
  });
}

export async function voteEndTrade(roomId: string, participantId: string) {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (!room) throw new Error('Room not found.');
    if (room.status !== 'TRADING') throw new Error('Trade Window is not currently active.');

    const partRes = await client.query(
      'SELECT * FROM room_participants WHERE id = $1 AND room_id = $2',
      [participantId, roomId]
    );
    if (!partRes.rows[0]) throw new Error('Participant not found in room.');

    await client.query(
      `INSERT INTO room_trade_end_votes (room_id, participant_id)
       VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [roomId, participantId]
    );

    const [eligibleRes, votesRes] = await Promise.all([
      client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM room_participants
         WHERE room_id = $1 AND is_connected = TRUE AND (assigned_franchise_code IS NOT NULL OR role = 'HOST')`,
        [roomId]
      ),
      client.query<{ cnt: number }>(
        'SELECT COUNT(*)::int AS cnt FROM room_trade_end_votes WHERE room_id = $1',
        [roomId]
      ),
    ]);

    const totalEligible = Math.max(1, eligibleRes.rows[0]?.cnt ?? 1);
    const majorityNeeded = Math.floor(totalEligible / 2) + 1;
    const votesCount = votesRes.rows[0]?.cnt ?? 0;

    let endedByMajority = false;
    if (votesCount >= majorityNeeded) {
      await client.query(
        "UPDATE room_trades SET status = 'CANCELLED', resolved_at = NOW() WHERE room_id = $1 AND status = 'PENDING'",
        [roomId]
      );
      await client.query('DELETE FROM room_trade_end_votes WHERE room_id = $1', [roomId]);
      await client.query(
        `UPDATE auction_rooms
         SET status = 'READY_TO_START', trade_expires_at = NULL, updated_at = NOW()
         WHERE id = $1`,
        [roomId]
      );
      endedByMajority = true;
    }

    return { votesCount, totalEligible, majorityNeeded, endedByMajority };
  });
}

export async function proposeTrade(
  roomId: string,
  actorParticipantId: string,
  input: {
    proposerFranchiseCode: string;
    targetFranchiseCode: string;
    tradeType: 'ALL_CASH' | 'PLAYER_SWAP';
    offeredPlayerId?: string | null;
    requestedPlayerId: string;
    cashAdjustmentCr?: number;
  }
) {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (!room) throw new Error('Room not found.');
    if (room.status !== 'TRADING') throw new Error('Trade Window must be open to propose a trade.');
    if (input.proposerFranchiseCode === input.targetFranchiseCode) {
      throw new Error('Cannot trade with the same franchise.');
    }

    await verifyFranchiseActor(client, roomId, actorParticipantId, input.proposerFranchiseCode);

    const reqPlayer = await client.query(
      'SELECT * FROM room_retentions WHERE room_id = $1 AND franchise_code = $2 AND player_id = $3',
      [roomId, input.targetFranchiseCode, input.requestedPlayerId]
    );
    if (reqPlayer.rowCount === 0) {
      throw new Error(`Requested player is not on ${input.targetFranchiseCode}'s retained roster.`);
    }

    if (input.tradeType === 'PLAYER_SWAP') {
      if (!input.offeredPlayerId) throw new Error('Select a player to offer in a player swap.');
      const offPlayer = await client.query(
        'SELECT * FROM room_retentions WHERE room_id = $1 AND franchise_code = $2 AND player_id = $3',
        [roomId, input.proposerFranchiseCode, input.offeredPlayerId]
      );
      if (offPlayer.rowCount === 0) {
        throw new Error(`Offered player is not on ${input.proposerFranchiseCode}'s retained roster.`);
      }
    }

    const res = await client.query<{ id: string }>(
      `INSERT INTO room_trades (
         room_id, proposer_franchise_code, target_franchise_code, trade_type,
         offered_player_id, requested_player_id, cash_adjustment_cr, created_by_participant_id
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING id`,
      [
        roomId,
        input.proposerFranchiseCode,
        input.targetFranchiseCode,
        input.tradeType,
        input.tradeType === 'PLAYER_SWAP' ? input.offeredPlayerId : null,
        input.requestedPlayerId,
        Number(input.cashAdjustmentCr ?? 0),
        actorParticipantId,
      ]
    );

    return { tradeId: res.rows[0].id };
  });
}

export async function respondToTrade(
  roomId: string,
  actorParticipantId: string,
  tradeId: string,
  accept: boolean
) {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (!room) throw new Error('Room not found.');
    if (room.status !== 'TRADING') throw new Error('Trade Window is closed.');
    const config: RoomConfig = room.config_json;

    const tradeRes = await client.query(
      'SELECT * FROM room_trades WHERE id = $1 AND room_id = $2 FOR UPDATE',
      [tradeId, roomId]
    );
    const trade = tradeRes.rows[0];
    if (!trade) throw new Error('Trade proposal not found.');
    if (trade.status !== 'PENDING') throw new Error(`Trade is already ${trade.status}.`);

    await verifyFranchiseActor(client, roomId, actorParticipantId, trade.target_franchise_code);

    if (!accept) {
      await client.query(
        "UPDATE room_trades SET status = 'REJECTED', resolved_at = NOW() WHERE id = $1",
        [tradeId]
      );
      return { status: 'REJECTED' };
    }

    const rfProposerRes = await client.query(
      'SELECT * FROM room_franchises WHERE room_id = $1 AND franchise_code = $2 FOR UPDATE',
      [roomId, trade.proposer_franchise_code]
    );
    const rfTargetRes = await client.query(
      'SELECT * FROM room_franchises WHERE room_id = $1 AND franchise_code = $2 FOR UPDATE',
      [roomId, trade.target_franchise_code]
    );
    const rfProposer = rfProposerRes.rows[0];
    const rfTarget = rfTargetRes.rows[0];

    const reqRetRes = await client.query(
      'SELECT * FROM room_retentions WHERE room_id = $1 AND franchise_code = $2 AND player_id = $3 FOR UPDATE',
      [roomId, trade.target_franchise_code, trade.requested_player_id]
    );
    const reqRet = reqRetRes.rows[0];
    if (!reqRet) throw new Error('Requested player is no longer available for trade.');

    const offRet = trade.offered_player_id
      ? (
          await client.query(
            'SELECT * FROM room_retentions WHERE room_id = $1 AND franchise_code = $2 AND player_id = $3 FOR UPDATE',
            [roomId, trade.proposer_franchise_code, trade.offered_player_id]
          )
        ).rows[0]
      : null;
    if (trade.trade_type === 'PLAYER_SWAP' && !offRet) {
      throw new Error('Offered player is no longer on proposer roster.');
    }

    const cashLakhs = toLakhs(trade.cash_adjustment_cr);
    const reqValLakhs = toLakhs(reqRet.actual_salary_cr);
    const offValLakhs = offRet ? toLakhs(offRet.actual_salary_cr) : 0;

    // Purse & overseas & squad checks
    let proposerNewPurseLakhs: number;
    let targetNewPurseLakhs: number;
    let proposerNewSpentLakhs: number;
    let targetNewSpentLakhs: number;
    let proposerNewSquad: number;
    let targetNewSquad: number;
    let proposerNewOs: number;
    let targetNewOs: number;

    if (trade.trade_type === 'ALL_CASH') {
      const feeLakhs = cashLakhs > 0 ? cashLakhs : reqValLakhs;
      proposerNewPurseLakhs = toLakhs(rfProposer.remaining_purse_cr) - feeLakhs;
      targetNewPurseLakhs = toLakhs(rfTarget.remaining_purse_cr) + feeLakhs;
      proposerNewSpentLakhs = toLakhs(rfProposer.retention_spent_cr) + feeLakhs;
      targetNewSpentLakhs = Math.max(0, toLakhs(rfTarget.retention_spent_cr) - reqValLakhs);
      proposerNewSquad = Number(rfProposer.squad_count) + 1;
      targetNewSquad = Math.max(0, Number(rfTarget.squad_count) - 1);
      proposerNewOs = Number(rfProposer.overseas_count) + (reqRet.is_overseas ? 1 : 0);
      targetNewOs = Math.max(0, Number(rfTarget.overseas_count) - (reqRet.is_overseas ? 1 : 0));

      await client.query(
        `UPDATE room_retentions
         SET franchise_code = $1, actual_salary_cr = $2, deduction_cr = $2
         WHERE id = $3`,
        [trade.proposer_franchise_code, toCrores(feeLakhs), reqRet.id]
      );
    } else {
      // PLAYER_SWAP: swap player contracts + optional cash adjustment
      const netSalaryDiffProposer = reqValLakhs - offValLakhs;
      proposerNewPurseLakhs = toLakhs(rfProposer.remaining_purse_cr) - netSalaryDiffProposer - cashLakhs;
      targetNewPurseLakhs = toLakhs(rfTarget.remaining_purse_cr) + netSalaryDiffProposer + cashLakhs;
      proposerNewSpentLakhs = Math.max(0, toLakhs(rfProposer.retention_spent_cr) + netSalaryDiffProposer + cashLakhs);
      targetNewSpentLakhs = Math.max(0, toLakhs(rfTarget.retention_spent_cr) - netSalaryDiffProposer - cashLakhs);
      proposerNewSquad = Number(rfProposer.squad_count);
      targetNewSquad = Number(rfTarget.squad_count);
      proposerNewOs = Number(rfProposer.overseas_count) + (reqRet.is_overseas ? 1 : 0) - (offRet.is_overseas ? 1 : 0);
      targetNewOs = Number(rfTarget.overseas_count) + (offRet.is_overseas ? 1 : 0) - (reqRet.is_overseas ? 1 : 0);

      await client.query(
        'UPDATE room_retentions SET franchise_code = $1 WHERE id = $2',
        [trade.proposer_franchise_code, reqRet.id]
      );
      await client.query(
        'UPDATE room_retentions SET franchise_code = $1 WHERE id = $2',
        [trade.target_franchise_code, offRet.id]
      );
    }

    if (proposerNewPurseLakhs < 0) throw new Error(`${trade.proposer_franchise_code} lacks sufficient purse for this trade.`);
    if (targetNewPurseLakhs < 0) throw new Error(`${trade.target_franchise_code} lacks sufficient purse for this trade.`);
    if (proposerNewSquad > config.maxSquadSize || targetNewSquad > config.maxSquadSize) {
      throw new Error('Trade would exceed maximum squad size.');
    }
    if (proposerNewOs > config.maxOverseas || targetNewOs > config.maxOverseas) {
      throw new Error(`Trade would exceed maximum overseas limit (${config.maxOverseas}).`);
    }

    await client.query(
      `UPDATE room_franchises
       SET remaining_purse_cr = $1,
           retention_spent_cr = $2,
           squad_count = $3,
           overseas_count = $4,
           retained_count = (SELECT COUNT(*)::int FROM room_retentions WHERE room_id = $5 AND franchise_code = $6)
       WHERE room_id = $5 AND franchise_code = $6`,
      [
        toCrores(proposerNewPurseLakhs),
        toCrores(proposerNewSpentLakhs),
        proposerNewSquad,
        proposerNewOs,
        roomId,
        trade.proposer_franchise_code,
      ]
    );

    await client.query(
      `UPDATE room_franchises
       SET remaining_purse_cr = $1,
           retention_spent_cr = $2,
           squad_count = $3,
           overseas_count = $4,
           retained_count = (SELECT COUNT(*)::int FROM room_retentions WHERE room_id = $5 AND franchise_code = $6)
       WHERE room_id = $5 AND franchise_code = $6`,
      [
        toCrores(targetNewPurseLakhs),
        toCrores(targetNewSpentLakhs),
        targetNewSquad,
        targetNewOs,
        roomId,
        trade.target_franchise_code,
      ]
    );

    await client.query(
      "UPDATE room_trades SET status = 'ACCEPTED', resolved_at = NOW() WHERE id = $1",
      [tradeId]
    );

    // Cancel any other pending trades involving the moved player(s)
    const movedIds = [trade.requested_player_id, ...(trade.offered_player_id ? [trade.offered_player_id] : [])];
    await client.query(
      `UPDATE room_trades
       SET status = 'CANCELLED', resolved_at = NOW()
       WHERE room_id = $1 AND id <> $2 AND status = 'PENDING'
         AND (requested_player_id = ANY($3::uuid[]) OR offered_player_id = ANY($3::uuid[]))`,
      [roomId, tradeId, movedIds]
    );

    return { status: 'ACCEPTED' };
  });
}

// ======================== NEXT POOL VOTING ========================

export async function castPoolVote(roomId: string, participantId: string, auctionSet: string) {
  return withTransaction(async (client) => {
    const partRes = await client.query(
      'SELECT id, is_banned FROM room_participants WHERE id = $1 AND room_id = $2',
      [participantId, roomId]
    );
    const part = partRes.rows[0];
    if (!part) throw new Error('Participant not found in room.');
    if (part.is_banned) throw new Error('You have been banned from this auction room.');

    const existsSet = await client.query(
      `SELECT 1 FROM room_auction_lots WHERE room_id = $1 AND status = 'QUEUED' AND auction_set = $2 LIMIT 1`,
      [roomId, auctionSet]
    );
    if (existsSet.rowCount === 0) {
      throw new Error(`Pool "${auctionSet}" has no remaining queued players.`);
    }

    await client.query(
      `INSERT INTO room_pool_votes (room_id, participant_id, auction_set, updated_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (room_id, participant_id)
       DO UPDATE SET auction_set = EXCLUDED.auction_set, updated_at = NOW()`,
      [roomId, participantId, auctionSet]
    );

    const roomRes = await client.query('SELECT status FROM auction_rooms WHERE id = $1', [roomId]);
    let finalizedResult: Record<string, unknown> | null = null;

    if (roomRes.rows[0]?.status === 'POOL_VOTING') {
      const eligRes = await client.query<{ id: string }>(
        `SELECT id FROM room_participants
         WHERE room_id = $1 AND is_connected = TRUE AND is_banned = FALSE
           AND (assigned_franchise_code IS NOT NULL OR role = 'HOST')`,
        [roomId]
      );
      const voteCountRes = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM room_pool_votes WHERE room_id = $1`,
        [roomId]
      );
      if (eligRes.rows.length > 0 && voteCountRes.rows[0].cnt >= eligRes.rows.length) {
        finalizedResult = await finalizePoolVotingInternal(client, roomId);
      }
    }

    return { ok: true, auctionSet, finalized: Boolean(finalizedResult?.finalized), ...(finalizedResult || {}) };
  });
}

export async function switchToVotedPool(roomId: string, hostParticipantId: string) {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (!room) throw new Error('Room not found.');

    const host = await client.query(
      "SELECT 1 FROM room_participants WHERE id = $1 AND room_id = $2 AND role = 'HOST'",
      [hostParticipantId, roomId]
    );
    if (host.rowCount === 0) throw new Error('Only host can switch to the voted pool.');

    // If current lot is ACTIVE with no bids yet, put it back in QUEUED cleanly
    if (room.current_lot_id) {
      const lotRes = await client.query(
        'SELECT id, status, highest_bidder_franchise_code FROM room_auction_lots WHERE id = $1 FOR UPDATE',
        [room.current_lot_id]
      );
      const lot = lotRes.rows[0];
      if (lot && lot.status === 'ACTIVE') {
        if (lot.highest_bidder_franchise_code) {
          throw new Error('Cannot switch pools while the active player already has live bids.');
        }
        await client.query(
          "UPDATE room_auction_lots SET status = 'QUEUED', timer_expires_at = NULL WHERE id = $1",
          [lot.id]
        );
      }
    }

    if (room.status === 'POOL_VOTING') {
      return finalizePoolVotingInternal(client, roomId);
    }

    // Move straight into voted pool
    const votedSetRes = await client.query<{ auction_set: string }>(
      `SELECT l.auction_set,
              COUNT(v.participant_id)::int AS vote_count,
              MIN(l.lot_order)::int AS min_order
       FROM room_auction_lots l
       LEFT JOIN room_pool_votes v ON v.room_id = l.room_id AND v.auction_set = l.auction_set
       WHERE l.room_id = $1 AND l.status = 'QUEUED'
       GROUP BY l.auction_set
       ORDER BY vote_count DESC, min_order ASC
       LIMIT 1`,
      [roomId]
    );
    if (votedSetRes.rows[0]) {
      await client.query('UPDATE auction_rooms SET current_auction_set = $2 WHERE id = $1', [
        roomId,
        votedSetRes.rows[0].auction_set,
      ]);
    }
    await client.query('DELETE FROM room_pool_votes WHERE room_id = $1', [roomId]);

    return activateNextLotInternal(client, roomId, room.config_json.timerSeconds, { skipVoting: true });
  });
}

// ======================== PLAYER NOMINATIONS WINDOW ========================

export async function openNominations(
  roomId: string,
  hostParticipantId: string,
  durationSeconds = 360
) {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (!room) throw new Error('Room not found.');

    const host = await client.query(
      "SELECT 1 FROM room_participants WHERE id = $1 AND room_id = $2 AND role = 'HOST'",
      [hostParticipantId, roomId]
    );
    if (host.rowCount === 0) throw new Error('Only host can call nominations.');

    if (room.status === 'LOBBY' || room.status === 'RETENTION' || room.status === 'TRADING') {
      throw new Error('Start the auction first before calling player nominations.');
    }

    // Pause active lot cleanly if no bids placed yet; if bids exist, require resolving current bid first
    if (room.current_lot_id) {
      const lotRes = await client.query(
        'SELECT id, status, highest_bidder_franchise_code FROM room_auction_lots WHERE id = $1 FOR UPDATE',
        [room.current_lot_id]
      );
      const lot = lotRes.rows[0];
      if (lot && lot.status === 'ACTIVE') {
        if (lot.highest_bidder_franchise_code) {
          throw new Error('Wait for the current active bid timer to finish before calling nominations.');
        }
        await client.query(
          "UPDATE room_auction_lots SET status = 'QUEUED', timer_expires_at = NULL WHERE id = $1",
          [lot.id]
        );
      } else if (lot && lot.status.startsWith('RTM')) {
        throw new Error('Finish the current RTM decision before calling nominations.');
      }
    }

    const nextRound = Number(room.nomination_round || 0) + 1;
    const seconds = Math.max(30, Math.min(900, durationSeconds));

    await client.query('UPDATE room_franchises SET nomination_submitted = FALSE WHERE room_id = $1', [
      roomId,
    ]);
    await client.query(
      `UPDATE auction_rooms
       SET status = 'NOMINATIONS',
           current_lot_id = NULL,
           nomination_round = $2,
           nomination_duration_seconds = $3,
           nomination_expires_at = NOW() + ($3::int * interval '1 second'),
           updated_at = NOW()
       WHERE id = $1`,
      [roomId, nextRound, seconds]
    );

    return { nominationRound: nextRound, durationSeconds: seconds };
  });
}

export async function submitFranchiseNominations(
  roomId: string,
  actorParticipantId: string,
  franchiseCode: string,
  playerIds: string[],
  submitAndLock = true
) {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (!room) throw new Error('Room not found.');
    if (room.status !== 'NOMINATIONS') throw new Error('Nominations window is not open.');

    await verifyFranchiseActor(client, roomId, actorParticipantId, franchiseCode);
    const round = Number(room.nomination_round || 1);

    await client.query(
      'DELETE FROM room_nominations WHERE room_id = $1 AND nomination_round = $2 AND franchise_code = $3',
      [roomId, round, franchiseCode]
    );

    const uniqueIds = Array.from(new Set(playerIds));
    for (const pid of uniqueIds) {
      const validLot = await client.query(
        `SELECT 1 FROM room_auction_lots WHERE room_id = $1 AND player_id = $2 AND status IN ('QUEUED', 'UNSOLD')`,
        [roomId, pid]
      );
      if ((validLot.rowCount ?? 0) === 0) continue;

      await client.query(
        `INSERT INTO room_nominations (room_id, nomination_round, franchise_code, player_id)
         VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
        [roomId, round, franchiseCode, pid]
      );
    }

    let movedToReady = false;
    if (submitAndLock) {
      await client.query(
        'UPDATE room_franchises SET nomination_submitted = TRUE WHERE room_id = $1 AND franchise_code = $2',
        [roomId, franchiseCode]
      );

      const assignedRes = await client.query<{ nomination_submitted: boolean }>(
        `SELECT DISTINCT rf.franchise_code, rf.nomination_submitted
         FROM room_participants rp
         JOIN room_franchises rf ON rf.room_id = rp.room_id AND rf.franchise_code = rp.assigned_franchise_code
         WHERE rp.room_id = $1 AND rp.assigned_franchise_code IS NOT NULL`,
        [roomId]
      );

      const allSubmitted =
        assignedRes.rows.length > 0 && assignedRes.rows.every((r) => Boolean(r.nomination_submitted));
      if (allSubmitted) {
        await client.query(
          `UPDATE auction_rooms SET status = 'NOMINATION_READY', nomination_expires_at = NULL, updated_at = NOW() WHERE id = $1`,
          [roomId]
        );
        movedToReady = true;
      }
    }

    return { count: uniqueIds.length, submitAndLock, movedToReady };
  });
}

export async function endNominationsPhase(roomId: string, hostParticipantId?: string) {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (!room) throw new Error('Room not found.');

    if (hostParticipantId) {
      const host = await client.query(
        "SELECT 1 FROM room_participants WHERE id = $1 AND room_id = $2 AND role = 'HOST'",
        [hostParticipantId, roomId]
      );
      if (host.rowCount === 0) throw new Error('Only host can end nominations.');
    }

    if (room.status !== 'NOMINATIONS') return { movedToReady: false };

    await client.query(
      `UPDATE auction_rooms SET status = 'NOMINATION_READY', nomination_expires_at = NULL, updated_at = NOW() WHERE id = $1`,
      [roomId]
    );
    return { movedToReady: true };
  });
}

export async function startNominatedBidding(roomId: string, hostParticipantId: string) {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (!room) throw new Error('Room not found.');

    const host = await client.query(
      "SELECT 1 FROM room_participants WHERE id = $1 AND room_id = $2 AND role = 'HOST'",
      [hostParticipantId, roomId]
    );
    if (host.rowCount === 0) throw new Error('Only host can start nominated bidding.');

    const round = Number(room.nomination_round || 1);
    const nomRes = await client.query<{ player_id: string }>(
      `SELECT DISTINCT player_id FROM room_nominations WHERE room_id = $1 AND nomination_round = $2`,
      [roomId, round]
    );

    const nominatedIds = nomRes.rows.map((r) => r.player_id);
    if (nominatedIds.length > 0) {
      const minOrderRes = await client.query<{ min_order: number }>(
        'SELECT COALESCE(MIN(lot_order), 1)::int AS min_order FROM room_auction_lots WHERE room_id = $1',
        [roomId]
      );
      let order = minOrderRes.rows[0].min_order - nominatedIds.length - 1;

      for (const pid of nominatedIds) {
        await client.query(
          `UPDATE room_auction_lots
           SET status = 'QUEUED',
               auction_set = 'NOMINATED_SPECIAL',
               lot_order = $1,
               current_bid_cr = 0,
               highest_bidder_franchise_code = NULL,
               acquisition_method = NULL,
               winning_franchise_code = NULL,
               final_price_cr = 0,
               sold_at = NULL
           WHERE room_id = $2 AND player_id = $3 AND status IN ('QUEUED', 'UNSOLD')`,
          [order++, roomId, pid]
        );
      }

      await client.query(
        `UPDATE auction_rooms SET current_auction_set = 'NOMINATED_SPECIAL', nomination_expires_at = NULL WHERE id = $1`,
        [roomId]
      );
    }

    return activateNextLotInternal(client, roomId, room.config_json.timerSeconds, { skipVoting: true });
  });
}

// ======================== PLAYING XI & TEAM ANALYZER ========================

export async function savePlayingXi(
  roomId: string,
  actorParticipantId: string,
  franchiseCode: string,
  playerIds: string[],
  captainPlayerId?: string | null,
  mode: 'MANUAL' | 'AI' = 'MANUAL'
) {
  return withTransaction(async (client) => {
    await verifyFranchiseActor(client, roomId, actorParticipantId, franchiseCode);

    const uniqueIds = Array.from(new Set(playerIds));
    const [retRes, soldRes] = await Promise.all([
      client.query<{ player_id: string; is_overseas: boolean }>(
        `SELECT player_id, is_overseas FROM room_retentions WHERE room_id = $1 AND franchise_code = $2`,
        [roomId, franchiseCode]
      ),
      client.query<{ player_id: string; is_overseas: boolean }>(
        `SELECT l.player_id, p.is_overseas
         FROM room_auction_lots l JOIN players p ON p.id = l.player_id
         WHERE l.room_id = $1 AND l.winning_franchise_code = $2 AND l.status = 'SOLD'`,
        [roomId, franchiseCode]
      ),
    ]);

    const rosterMap = new Map<string, boolean>();
    for (const r of retRes.rows) rosterMap.set(r.player_id, Boolean(r.is_overseas));
    for (const s of soldRes.rows) rosterMap.set(s.player_id, Boolean(s.is_overseas));

    if (uniqueIds.length > 11) {
      throw new Error('Playing XI cannot have more than 11 players.');
    }
    if (rosterMap.size >= 11 && uniqueIds.length !== 11) {
      throw new Error(`Please select exactly 11 players for your Playing XI (selected ${uniqueIds.length}).`);
    }

    let osCount = 0;
    for (const pid of uniqueIds) {
      if (!rosterMap.has(pid)) {
        throw new Error('All Playing XI players must belong to your franchise squad.');
      }
      if (rosterMap.get(pid)) osCount++;
    }
    if (osCount > 4) {
      throw new Error(`IPL Playing XI allows maximum 4 overseas players (selected ${osCount}).`);
    }

    const validCaptain = captainPlayerId && uniqueIds.includes(captainPlayerId) ? captainPlayerId : uniqueIds[0] || null;

    await client.query(
      `INSERT INTO room_playing_xis (room_id, franchise_code, player_ids, captain_player_id, selection_mode, updated_at)
       VALUES ($1, $2, $3::uuid[], $4, $5, NOW())
       ON CONFLICT (room_id, franchise_code)
       DO UPDATE SET player_ids = EXCLUDED.player_ids,
                     captain_player_id = EXCLUDED.captain_player_id,
                     selection_mode = EXCLUDED.selection_mode,
                     updated_at = NOW()`,
      [roomId, franchiseCode, uniqueIds, validCaptain, mode]
    );

    const statusRes = await client.query<{ status: string }>('SELECT status FROM auction_rooms WHERE id = $1', [roomId]);
    if (statusRes.rows[0]?.status === 'COMPLETED') {
      await recordAuctionHistoryForRoom(client, roomId);
    }

    return { playerIds: uniqueIds, captainPlayerId: validCaptain, mode };
  });
}

export async function autoPickPlayingXi(
  roomId: string,
  actorParticipantId: string,
  franchiseCode: string
) {
  return withTransaction(async (client) => {
    await verifyFranchiseActor(client, roomId, actorParticipantId, franchiseCode);

    const [retRes, soldRes] = await Promise.all([
      client.query(
        `SELECT rr.player_id, rr.deduction_cr AS price_cr, p.name, p.nationality, p.is_overseas, p.playing_role, rr.is_capped, p.stats_json
         FROM room_retentions rr JOIN players p ON p.id = rr.player_id
         WHERE rr.room_id = $1 AND rr.franchise_code = $2`,
        [roomId, franchiseCode]
      ),
      client.query(
        `SELECT l.player_id, l.final_price_cr AS price_cr, p.name, p.nationality, p.is_overseas, p.playing_role, p.is_capped, p.stats_json
         FROM room_auction_lots l JOIN players p ON p.id = l.player_id
         WHERE l.room_id = $1 AND l.winning_franchise_code = $2 AND l.status = 'SOLD'`,
        [roomId, franchiseCode]
      ),
    ]);

    const roster: RosterPlayerForAnalysis[] = [
      ...retRes.rows.map((r) => ({
        playerId: r.player_id,
        name: r.name,
        nationality: r.nationality,
        isOverseas: Boolean(r.is_overseas),
        playingRole: r.playing_role,
        isCapped: Boolean(r.is_capped),
        priceCr: Number(r.price_cr),
        acquisitionMethod: 'RETAINED',
        statsJson: r.stats_json,
      })),
      ...soldRes.rows.map((s) => ({
        playerId: s.player_id,
        name: s.name,
        nationality: s.nationality,
        isOverseas: Boolean(s.is_overseas),
        playingRole: s.playing_role,
        isCapped: Boolean(s.is_capped),
        priceCr: Number(s.price_cr),
        acquisitionMethod: 'AUCTION',
        statsJson: s.stats_json,
      })),
    ];

    if (roster.length === 0) {
      throw new Error(`No players in ${franchiseCode}'s squad yet.`);
    }

    const picked = pickOptimalPlayingXi(roster, 4);
    await client.query(
      `INSERT INTO room_playing_xis (room_id, franchise_code, player_ids, captain_player_id, selection_mode, updated_at)
       VALUES ($1, $2, $3::uuid[], $4, 'AI', NOW())
       ON CONFLICT (room_id, franchise_code)
       DO UPDATE SET player_ids = EXCLUDED.player_ids,
                     captain_player_id = EXCLUDED.captain_player_id,
                     selection_mode = 'AI',
                     updated_at = NOW()`,
      [roomId, franchiseCode, picked.playerIds, picked.captainPlayerId]
    );

    const statusRes = await client.query<{ status: string }>('SELECT status FROM auction_rooms WHERE id = $1', [roomId]);
    if (statusRes.rows[0]?.status === 'COMPLETED') {
      await recordAuctionHistoryForRoom(client, roomId);
    }

    return picked;
  });
}

// ======================== LIVE ROOM CHAT ========================

export async function postChatMessage(
  roomId: string,
  participantId: string,
  input: {
    messageType: 'TEXT' | 'VOICE' | 'EMOJI' | 'GIF' | 'STICKER';
    content?: string;
    mediaData?: string | null;
  }
) {
  const partRes = await pool.query<{
    id: string;
    display_name: string;
    assigned_franchise_code: string | null;
    is_banned: boolean;
  }>(
    'SELECT id, display_name, assigned_franchise_code, is_banned FROM room_participants WHERE id = $1 AND room_id = $2',
    [participantId, roomId]
  );
  const part = partRes.rows[0];
  if (!part) throw new Error('Participant not found in room.');
  if (part.is_banned) throw new Error('You have been banned from this auction room.');

  if (input.mediaData && input.mediaData.length > 750_000) {
    throw new Error('Voice clip is too large (max ~500 KB). Keep recordings under 20 seconds.');
  }

  const res = await pool.query(
    `INSERT INTO room_chat_messages (room_id, participant_id, display_name, franchise_code, message_type, content, media_data)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      roomId,
      part.id,
      part.display_name,
      part.assigned_franchise_code,
      input.messageType,
      (input.content || '').slice(0, 1000),
      input.mediaData || null,
    ]
  );

  return res.rows[0];
}

// ======================== RESTART AUCTION IN SAME ROOM ========================

export async function restartAuctionInSameRoom(
  roomId: string,
  hostParticipantId: string,
  input?: {
    auctionType?: 'MEGA' | 'MINI' | 'CUSTOM';
    seasonYear?: number;
    rulesMode?: 'OFFICIAL' | 'CUSTOM';
    customConfig?: Partial<RoomConfig>;
  }
) {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (!room) throw new Error('Room not found.');

    const host = await client.query(
      "SELECT 1 FROM room_participants WHERE id = $1 AND room_id = $2 AND role = 'HOST'",
      [hostParticipantId, roomId]
    );
    if (host.rowCount === 0) throw new Error('Only host can start a new auction in this room.');

    // Save completed snapshot to user_auction_history before resetting if needed
    await recordAuctionHistoryForRoom(client, roomId);

    const nextType = input?.auctionType || (room.auction_type as 'MEGA' | 'MINI' | 'CUSTOM');
    const nextSeason = input?.seasonYear || Number(room.season_year);
    const nextRulesMode = input?.rulesMode || (room.rules_mode as 'OFFICIAL' | 'CUSTOM');
    const nextConfig = await resolveSeasonRoomConfig(client, {
      auctionType: nextType,
      seasonYear: nextSeason,
      rulesMode: nextRulesMode,
      customConfig: input?.customConfig || {
        timerSeconds: room.config_json?.timerSeconds,
        tradeDurationSeconds: room.config_json?.tradeDurationSeconds,
        enableTrading: room.config_json?.enableTrading,
      },
    });

    await Promise.all([
      client.query('DELETE FROM room_bids WHERE room_id = $1', [roomId]),
      client.query('DELETE FROM room_retentions WHERE room_id = $1', [roomId]),
      client.query('DELETE FROM room_auction_lots WHERE room_id = $1', [roomId]),
      client.query('DELETE FROM room_trades WHERE room_id = $1', [roomId]),
      client.query('DELETE FROM room_trade_end_votes WHERE room_id = $1', [roomId]),
      client.query('DELETE FROM room_pool_votes WHERE room_id = $1', [roomId]),
      client.query('DELETE FROM room_nominations WHERE room_id = $1', [roomId]),
      client.query('DELETE FROM room_playing_xis WHERE room_id = $1', [roomId]),
      client.query('DELETE FROM room_judiciary_cases WHERE room_id = $1', [roomId]),
    ]);

    const snapshotsRes = await client.query(
      'SELECT * FROM season_franchise_snapshots WHERE season_year = $1',
      [nextSeason]
    );
    const snapshotByCode = new Map(snapshotsRes.rows.map((r) => [r.franchise_code, r]));
    const rtmTotal = nextConfig.rtmEnabled ? nextConfig.rtmMaxCombinedWithRetentions : 0;

    const franchisesRes = await client.query<{ code: string }>('SELECT code FROM franchises ORDER BY code');
    for (const f of franchisesRes.rows) {
      const snap =
        nextType === 'MINI' && nextRulesMode === 'OFFICIAL' ? snapshotByCode.get(f.code) : undefined;
      const totalPurse = snap ? Number(snap.total_purse_cr) : nextConfig.basePurseCr;

      await client.query(
        `UPDATE room_franchises
         SET total_purse_cr = $3,
             remaining_purse_cr = $3,
             retention_spent_cr = 0,
             auction_spent_cr = 0,
             retained_count = 0,
             capped_retained_count = 0,
             uncapped_retained_count = 0,
             overseas_retained_count = 0,
             rtm_cards_total = $4,
             rtm_cards_remaining = $4,
             squad_count = 0,
             overseas_count = 0,
             retention_locked = FALSE,
             nomination_submitted = FALSE
         WHERE room_id = $1 AND franchise_code = $2`,
        [roomId, f.code, totalPurse, rtmTotal]
      );
    }

    const nextRound = Number(room.auction_round_number || 1) + 1;
    await client.query(
      `UPDATE auction_rooms
       SET auction_type = $2,
           season_year = $3,
           rules_mode = $4,
           config_json = $5,
           status = 'LOBBY',
           current_lot_id = NULL,
           current_auction_set = NULL,
           retention_expires_at = NULL,
           trade_expires_at = NULL,
           nomination_expires_at = NULL,
           pool_vote_expires_at = NULL,
           pool_preview_expires_at = NULL,
           judiciary_previous_status = NULL,
           accelerated_round_done = FALSE,
           nomination_round = 0,
           auction_round_number = $6,
           updated_at = NOW()
       WHERE id = $1`,
      [roomId, nextType, nextSeason, nextRulesMode, JSON.stringify(nextConfig), nextRound]
    );

    return { restarted: true, auctionRoundNumber: nextRound };
  });
}

// ======================== JUDICIARY ROOM (HOST BAN & JURY POLL) ========================

export async function initiateBanCase(
  roomId: string,
  hostParticipantId: string,
  targetParticipantId: string
) {
  return withTransaction(async (client) => {
    const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
    const room = roomRes.rows[0];
    if (!room) throw new Error('Room not found.');
    if (room.status === 'JUDICIARY') {
      throw new Error('A Judiciary case is already in progress.');
    }

    const hostRes = await client.query(
      "SELECT id FROM room_participants WHERE id = $1 AND room_id = $2 AND role = 'HOST'",
      [hostParticipantId, roomId]
    );
    if (hostRes.rowCount === 0) throw new Error('Only host can initiate a ban.');
    if (hostParticipantId === targetParticipantId) {
      throw new Error('Host cannot ban themselves.');
    }

    const targetRes = await client.query(
      'SELECT * FROM room_participants WHERE id = $1 AND room_id = $2 FOR UPDATE',
      [targetParticipantId, roomId]
    );
    const target = targetRes.rows[0];
    if (!target) throw new Error('Target participant not found in room.');
    if (target.is_banned) throw new Error('This participant is already banned.');

    if (room.current_lot_id) {
      await client.query('UPDATE room_auction_lots SET timer_expires_at = NULL WHERE id = $1', [
        room.current_lot_id,
      ]);
    }

    const previousStatus = room.status as string;
    await client.query(
      `UPDATE auction_rooms
       SET status = 'JUDICIARY',
           judiciary_previous_status = $2,
           updated_at = NOW()
       WHERE id = $1`,
      [roomId, previousStatus]
    );

    const caseRes = await client.query(
      `INSERT INTO room_judiciary_cases (
         room_id, initiated_by_participant_id, target_participant_id,
         target_display_name, target_franchise_code, previous_status,
         status, report_expires_at
       ) VALUES ($1,$2,$3,$4,$5,$6,'HOST_REPORT',NOW() + interval '180 seconds')
       RETURNING *`,
      [
        roomId,
        hostParticipantId,
        targetParticipantId,
        target.display_name,
        target.assigned_franchise_code,
        previousStatus,
      ]
    );

    return caseRes.rows[0];
  });
}

export async function submitJudiciaryReport(
  roomId: string,
  caseId: string,
  hostParticipantId: string,
  input: { reportText?: string; reportVoiceData?: string | null }
) {
  return withTransaction(async (client) => {
    const caseRes = await client.query(
      'SELECT * FROM room_judiciary_cases WHERE id = $1 AND room_id = $2 FOR UPDATE',
      [caseId, roomId]
    );
    const c = caseRes.rows[0];
    if (!c) throw new Error('Judiciary case not found.');
    if (c.status !== 'HOST_REPORT') throw new Error('Report stage has already ended.');
    if (c.initiated_by_participant_id !== hostParticipantId) {
      throw new Error('Only the host can submit the ban report.');
    }

    const text = (input.reportText || '').trim();
    const voice = input.reportVoiceData || null;
    if (!text && !voice) {
      throw new Error('Please provide your reasons via text or voice recording before submitting.');
    }
    if (voice && voice.length > 750_000) {
      throw new Error('Voice statement is too large (max ~500 KB).');
    }

    const updRes = await client.query(
      `UPDATE room_judiciary_cases
       SET status = 'VOTING',
           report_text = $1,
           report_voice_data = $2,
           vote_expires_at = NOW() + interval '90 seconds'
       WHERE id = $3
       RETURNING *`,
      [text.slice(0, 2000), voice, caseId]
    );

    return updRes.rows[0];
  });
}

async function resolveJudiciaryCaseInternal(
  client: pg.PoolClient,
  roomId: string,
  caseId: string,
  reason: string
) {
  const caseRes = await client.query(
    'SELECT * FROM room_judiciary_cases WHERE id = $1 AND room_id = $2 FOR UPDATE',
    [caseId, roomId]
  );
  const c = caseRes.rows[0];
  if (!c || (c.status !== 'HOST_REPORT' && c.status !== 'VOTING')) {
    return { resolved: false };
  }

  let nextCaseStatus: 'BANNED' | 'DISMISSED' = 'DISMISSED';
  let supportCount = 0;
  let opposeCount = 0;

  if (c.status === 'VOTING') {
    const votesRes = await client.query<{ vote: 'SUPPORT' | 'OPPOSE' }>(
      'SELECT vote FROM room_judiciary_votes WHERE case_id = $1',
      [caseId]
    );
    supportCount = votesRes.rows.filter((v) => v.vote === 'SUPPORT').length;
    opposeCount = votesRes.rows.filter((v) => v.vote === 'OPPOSE').length;
    if (supportCount > opposeCount) {
      nextCaseStatus = 'BANNED';
    }
  }

  await client.query(
    `UPDATE room_judiciary_cases
     SET status = $1, decision_reason = $2, resolved_at = NOW()
     WHERE id = $3`,
    [nextCaseStatus, reason, caseId]
  );

  if (nextCaseStatus === 'BANNED') {
    await client.query(
      `UPDATE room_participants
       SET is_banned = TRUE, banned_at = NOW(), assigned_franchise_code = NULL, is_connected = FALSE
       WHERE id = $1 AND room_id = $2`,
      [c.target_participant_id, roomId]
    );
    if (c.target_franchise_code) {
      await client.query(
        'UPDATE room_franchises SET auto_bid_enabled = TRUE WHERE room_id = $1 AND franchise_code = $2',
        [roomId, c.target_franchise_code]
      );
    }
  }

  const roomRes = await client.query('SELECT * FROM auction_rooms WHERE id = $1 FOR UPDATE', [roomId]);
  const room = roomRes.rows[0];
  const restoreStatus = c.previous_status || 'LIVE';

  await client.query(
    `UPDATE auction_rooms
     SET status = $2,
         judiciary_previous_status = NULL,
         updated_at = NOW()
     WHERE id = $1`,
    [roomId, restoreStatus]
  );

  if (restoreStatus === 'LIVE' && room?.current_lot_id) {
    const config: RoomConfig = room.config_json;
    await client.query(
      `UPDATE room_auction_lots
       SET timer_expires_at = NOW() + ($2::int * interval '1 second')
       WHERE id = $1 AND status IN ('ACTIVE', 'RTM_DECISION', 'RTM_COUNTER_BID', 'RTM_FINAL_MATCH')`,
      [room.current_lot_id, config.timerSeconds]
    );
  }

  return {
    resolved: true,
    decision: nextCaseStatus,
    targetParticipantId: c.target_participant_id,
    targetDisplayName: c.target_display_name,
    supportCount,
    opposeCount,
    restoredStatus: restoreStatus,
  };
}

export async function castJudiciaryVote(
  roomId: string,
  caseId: string,
  participantId: string,
  vote: 'SUPPORT' | 'OPPOSE'
) {
  return withTransaction(async (client) => {
    const caseRes = await client.query(
      'SELECT * FROM room_judiciary_cases WHERE id = $1 AND room_id = $2 FOR UPDATE',
      [caseId, roomId]
    );
    const c = caseRes.rows[0];
    if (!c) throw new Error('Judiciary case not found.');
    if (c.status !== 'VOTING') throw new Error('Judiciary voting is not currently open.');

    const partRes = await client.query(
      'SELECT id, is_banned FROM room_participants WHERE id = $1 AND room_id = $2',
      [participantId, roomId]
    );
    const part = partRes.rows[0];
    if (!part) throw new Error('Participant not found in room.');
    if (part.is_banned) throw new Error('Banned participants cannot vote.');

    if (participantId === c.initiated_by_participant_id) {
      throw new Error('Host cannot vote on their own ban proposal.');
    }
    if (participantId === c.target_participant_id) {
      throw new Error('The accused player cannot vote in their own ban poll.');
    }

    await client.query(
      `INSERT INTO room_judiciary_votes (case_id, participant_id, vote)
       VALUES ($1, $2, $3)
       ON CONFLICT (case_id, participant_id)
       DO UPDATE SET vote = EXCLUDED.vote, created_at = NOW()`,
      [caseId, participantId, vote]
    );

    // Resolve immediately if all connected eligible jury members have voted
    const [eligRes, castRes] = await Promise.all([
      client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM room_participants
         WHERE room_id = $1 AND is_connected = TRUE AND is_banned = FALSE
           AND id <> $2 AND id <> $3`,
        [roomId, c.initiated_by_participant_id, c.target_participant_id]
      ),
      client.query<{ cnt: number }>(
        'SELECT COUNT(*)::int AS cnt FROM room_judiciary_votes WHERE case_id = $1',
        [caseId]
      ),
    ]);

    let resolution: Record<string, unknown> | null = null;
    if (eligRes.rows[0].cnt > 0 && castRes.rows[0].cnt >= eligRes.rows[0].cnt) {
      resolution = await resolveJudiciaryCaseInternal(client, roomId, caseId, 'ALL_JURY_VOTED');
    }

    return { ok: true, vote, resolved: Boolean(resolution?.resolved), resolution };
  });
}

export async function resolveJudiciaryCase(roomId: string, caseId: string, reason = 'TIMER_EXPIRED') {
  return withTransaction(async (client) => {
    return resolveJudiciaryCaseInternal(client, roomId, caseId, reason);
  });
}
