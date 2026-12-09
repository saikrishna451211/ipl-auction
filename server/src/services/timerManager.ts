import type { Server as SocketIOServer } from 'socket.io';
import { pool, getSupabaseClient } from '../db/pool.js';
import {
  advanceToNextLot,
  endNominationsPhase,
  endRetentionPhase,
  endTradeWindow,
  finalizePoolVoting,
  getRoomSnapshot,
  handleRtmCounterBid,
  handleRtmDecision,
  handleRtmFinalMatch,
  placeBid,
  resolveExpiredOrHammerLot,
  resolveJudiciaryCase,
  startCurrentPreviewPool,
  type LotResolutionEvent,
} from './roomService.js';
import {
  calculateMaxAllowedBidLakhs,
  getIncrementLakhs,
  toCrores,
  toLakhs,
  type RoomConfig,
} from './auctionRules.js';

const pendingNextTimers = new Map<string, NodeJS.Timeout>();
const lastAiBidAt = new Map<string, number>();

export async function broadcastRoomUpdate(
  io: SocketIOServer,
  roomId: string,
  event?: { type: string; payload?: unknown }
) {
  const snapshot = await getRoomSnapshot(roomId);
  if (!snapshot) return;

  io.to(roomId).emit('room:state', snapshot);
  if (event) {
    io.to(roomId).emit(event.type, event.payload);
  }

  // Also broadcast lightweight invalidation over Supabase Realtime when configured
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const channel = supabase.channel(`auction-room-${roomId}`);
      await channel.send({
        type: 'broadcast',
        event: 'room_sync',
        payload: { roomId, updatedAt: snapshot.serverTime, eventType: event?.type || 'room:state' },
      });
    } catch {
      // Non-blocking fallback: Socket.IO already delivered full snapshot
    }
  }
}

export function scheduleNextLotAfterAnnouncement(io: SocketIOServer, roomId: string, delayMs = 3200) {
  const existing = pendingNextTimers.get(roomId);
  if (existing) clearTimeout(existing);

  const timer = setTimeout(async () => {
    pendingNextTimers.delete(roomId);
    try {
      const res = await advanceToNextLot(roomId);
      await broadcastRoomUpdate(io, roomId, {
        type: res.completed ? 'auction:completed' : 'lot:activated',
        payload: res,
      });
    } catch (err) {
      console.error(`[Timer] Failed advancing lot for room ${roomId}:`, err);
    }
  }, delayMs);

  pendingNextTimers.set(roomId, timer);
}

function deterministicAiCeilingCr(lotId: string, franchiseCode: string, basePriceCr: number, auctionSet: string): number {
  // Deterministic hash-based valuation so AI bids realistically and stops naturally
  let hash = 0;
  const key = `${lotId}:${franchiseCode}`;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) % 100000;
  }
  const factor = (hash % 100) / 100; // 0..0.99

  if (auctionSet.startsWith('MARQUEE')) {
    return Number((basePriceCr * (3.5 + factor * 8.5)).toFixed(2));
  }
  if (auctionSet.startsWith('UNCAPPED') || auctionSet === 'ACCELERATED') {
    return Number((basePriceCr * (1.5 + factor * 5.0)).toFixed(2));
  }
  return Number((basePriceCr * (2.0 + factor * 5.5)).toFixed(2));
}

async function runAiStepForActiveRooms(io: SocketIOServer) {
  const activeRes = await pool.query<{
    room_id: string;
    config_json: RoomConfig;
    lot_id: string;
    lot_status: string;
    base_price_cr: string;
    current_bid_cr: string;
    highest_bidder_franchise_code: string | null;
    rtm_eligible_franchise_code: string | null;
    rtm_counter_bid_cr: string | null;
    auction_set: string;
    is_overseas: boolean;
    timer_expires_at: string | null;
  }>(
    `SELECT r.id AS room_id, r.config_json,
            l.id AS lot_id, l.status AS lot_status, l.base_price_cr, l.current_bid_cr,
            l.highest_bidder_franchise_code, l.rtm_eligible_franchise_code, l.rtm_counter_bid_cr,
            l.auction_set, p.is_overseas, l.timer_expires_at
     FROM auction_rooms r
     JOIN room_auction_lots l ON l.id = r.current_lot_id
     JOIN players p ON p.id = l.player_id
     WHERE r.status = 'LIVE' AND l.timer_expires_at IS NOT NULL`
  );

  for (const row of activeRes.rows) {
    const now = Date.now();
    const lastBid = lastAiBidAt.get(row.lot_id) || 0;
    if (now - lastBid < 1800) continue;

    const msLeft = new Date(row.timer_expires_at!).getTime() - now;
    if (msLeft < 1200) continue; // let expiry handler resolve cleanly

    const aiFranchisesRes = await pool.query(
      `SELECT * FROM room_franchises WHERE room_id = $1 AND auto_bid_enabled = TRUE`,
      [row.room_id]
    );
    if (aiFranchisesRes.rowCount === 0) continue;

    const aiMap = new Map(aiFranchisesRes.rows.map((f) => [f.franchise_code, f]));
    const config = row.config_json;

    if (row.lot_status === 'ACTIVE') {
      const currentBidCr = Number(row.current_bid_cr);
      const basePriceCr = Number(row.base_price_cr);
      const nextBidCr =
        row.highest_bidder_franchise_code === null
          ? basePriceCr
          : toCrores(toLakhs(currentBidCr) + getIncrementLakhs(toLakhs(currentBidCr), config.bidIncrements));

      const eligibleAi = aiFranchisesRes.rows.filter((rf) => {
        if (rf.franchise_code === row.highest_bidder_franchise_code) return false;
        if (Number(rf.squad_count) >= config.maxSquadSize) return false;
        if (row.is_overseas && Number(rf.overseas_count) >= config.maxOverseas) return false;
        const { maxBidLakhs } = calculateMaxAllowedBidLakhs(
          {
            franchiseCode: rf.franchise_code,
            remainingPurseCr: Number(rf.remaining_purse_cr),
            squadCount: Number(rf.squad_count),
            overseasCount: Number(rf.overseas_count),
          },
          config
        );
        if (toLakhs(nextBidCr) > maxBidLakhs) return false;
        const ceiling = deterministicAiCeilingCr(row.lot_id, rf.franchise_code, basePriceCr, row.auction_set);
        return nextBidCr <= ceiling;
      });

      if (eligibleAi.length > 0) {
        const chosen = eligibleAi[Math.floor(Math.random() * eligibleAi.length)];
        try {
          lastAiBidAt.set(row.lot_id, now);
          const result = await placeBid({
            roomId: row.room_id,
            participantId: 'AI_SYSTEM',
            franchiseCode: chosen.franchise_code,
            bidAmountCr: nextBidCr,
            isAiSystem: true,
          });
          await broadcastRoomUpdate(io, row.room_id, { type: 'bid:placed', payload: result });
        } catch {
          // Ignore race condition on AI bid
        }
      }
    } else if (row.lot_status === 'RTM_DECISION' && row.rtm_eligible_franchise_code && aiMap.has(row.rtm_eligible_franchise_code)) {
      const ceiling = deterministicAiCeilingCr(
        row.lot_id,
        row.rtm_eligible_franchise_code,
        Number(row.base_price_cr),
        row.auction_set
      );
      const invoke = Number(row.current_bid_cr) <= ceiling;
      try {
        lastAiBidAt.set(row.lot_id, now);
        // Perform AI RTM decision directly by updating via system host bypass
        const hostRes = await pool.query('SELECT host_participant_id FROM auction_rooms WHERE id = $1', [
          row.room_id,
        ]);
        const hostId = hostRes.rows[0]?.host_participant_id;
        if (hostId) {
          const ev = await handleRtmDecision(row.room_id, hostId, row.rtm_eligible_franchise_code, invoke);
          await handleResolutionBroadcast(io, row.room_id, ev);
        }
      } catch {
        // Ignore
      }
    } else if (
      row.lot_status === 'RTM_COUNTER_BID' &&
      row.highest_bidder_franchise_code &&
      aiMap.has(row.highest_bidder_franchise_code)
    ) {
      try {
        lastAiBidAt.set(row.lot_id, now);
        const hostRes = await pool.query('SELECT host_participant_id FROM auction_rooms WHERE id = $1', [
          row.room_id,
        ]);
        const hostId = hostRes.rows[0]?.host_participant_id;
        if (hostId) {
          const ceiling = deterministicAiCeilingCr(
            row.lot_id,
            row.highest_bidder_franchise_code,
            Number(row.base_price_cr),
            row.auction_set
          );
          const current = Number(row.current_bid_cr);
          const hike = ceiling > current + 0.5 ? Number((current + 0.5).toFixed(2)) : null;
          const ev = await handleRtmCounterBid(row.room_id, hostId, row.highest_bidder_franchise_code, hike);
          await handleResolutionBroadcast(io, row.room_id, ev);
        }
      } catch {
        // Ignore
      }
    } else if (
      row.lot_status === 'RTM_FINAL_MATCH' &&
      row.rtm_eligible_franchise_code &&
      aiMap.has(row.rtm_eligible_franchise_code)
    ) {
      try {
        lastAiBidAt.set(row.lot_id, now);
        const hostRes = await pool.query('SELECT host_participant_id FROM auction_rooms WHERE id = $1', [
          row.room_id,
        ]);
        const hostId = hostRes.rows[0]?.host_participant_id;
        if (hostId) {
          const ceiling = deterministicAiCeilingCr(
            row.lot_id,
            row.rtm_eligible_franchise_code,
            Number(row.base_price_cr),
            row.auction_set
          );
          const price = Number(row.rtm_counter_bid_cr ?? row.current_bid_cr);
          const ev = await handleRtmFinalMatch(
            row.room_id,
            hostId,
            row.rtm_eligible_franchise_code,
            price <= ceiling
          );
          await handleResolutionBroadcast(io, row.room_id, ev);
        }
      } catch {
        // Ignore
      }
    }
  }
}

export async function handleResolutionBroadcast(
  io: SocketIOServer,
  roomId: string,
  event: LotResolutionEvent
) {
  await broadcastRoomUpdate(io, roomId, { type: 'lot:resolved', payload: event });
  if (event.type === 'SOLD' || event.type === 'UNSOLD') {
    scheduleNextLotAfterAnnouncement(io, roomId, 3200);
  }
}

export function startAuctionTicker(io: SocketIOServer): NodeJS.Timeout {
  return setInterval(async () => {
    try {
      // 0a. Auto-advance any expired 5-min Retention Windows -> Trading Window
      const expiredRetentionRes = await pool.query<{ id: string }>(
        `SELECT id FROM auction_rooms
         WHERE status = 'RETENTION' AND retention_expires_at IS NOT NULL AND retention_expires_at <= NOW()`
      );
      for (const r of expiredRetentionRes.rows) {
        try {
          const out = await endRetentionPhase(r.id);
          if (out.movedToTrading) {
            await broadcastRoomUpdate(io, r.id, { type: 'trade:started', payload: { reason: 'RETENTION_TIMER_EXPIRED' } });
          }
        } catch (err) {
          console.error('[Ticker] Retention expiry error:', err);
        }
      }

      // 0b. Close any expired Trading Windows -> READY_TO_START
      const expiredTradesRes = await pool.query<{ id: string }>(
        `SELECT id FROM auction_rooms
         WHERE status = 'TRADING' AND trade_expires_at IS NOT NULL AND trade_expires_at <= NOW()`
      );
      for (const r of expiredTradesRes.rows) {
        try {
          const ended = await endTradeWindow(r.id);
          if (ended.ended) {
            await broadcastRoomUpdate(io, r.id, { type: 'trade:ended', payload: { reason: 'TIMER_EXPIRED' } });
          }
        } catch (err) {
          console.error('[Ticker] Trade expiry error:', err);
        }
      }

      // 0c. Close any expired 6-min Nominations Windows -> NOMINATION_READY
      const expiredNomsRes = await pool.query<{ id: string }>(
        `SELECT id FROM auction_rooms
         WHERE status = 'NOMINATIONS' AND nomination_expires_at IS NOT NULL AND nomination_expires_at <= NOW()`
      );
      for (const r of expiredNomsRes.rows) {
        try {
          const out = await endNominationsPhase(r.id);
          if (out.movedToReady) {
            await broadcastRoomUpdate(io, r.id, {
              type: 'nominations:ready',
              payload: { reason: 'TIMER_EXPIRED', ...out },
            });
          }
        } catch (err) {
          console.error('[Ticker] Nominations expiry error:', err);
        }
      }

      // 0d. Finalize any expired Pool Voting -> 2-minute POOL_PREVIEW
      const expiredPoolVoteRes = await pool.query<{ id: string }>(
        `SELECT id FROM auction_rooms
         WHERE status = 'POOL_VOTING' AND pool_vote_expires_at IS NOT NULL AND pool_vote_expires_at <= NOW()`
      );
      for (const r of expiredPoolVoteRes.rows) {
        try {
          const out = await finalizePoolVoting(r.id);
          if (out.finalized) {
            await broadcastRoomUpdate(io, r.id, { type: 'pool:preview', payload: out });
          }
        } catch (err) {
          console.error('[Ticker] Pool voting expiry error:', err);
        }
      }

      // 0e. Start bidding when 2-minute Pool Preview countdown finishes
      const expiredPreviewRes = await pool.query<{ id: string }>(
        `SELECT id FROM auction_rooms
         WHERE status = 'POOL_PREVIEW' AND pool_preview_expires_at IS NOT NULL AND pool_preview_expires_at <= NOW()`
      );
      for (const r of expiredPreviewRes.rows) {
        try {
          const out = await startCurrentPreviewPool(r.id);
          if (out.started) {
            await broadcastRoomUpdate(io, r.id, { type: 'lot:activated', payload: out });
          }
        } catch (err) {
          console.error('[Ticker] Pool preview expiry error:', err);
        }
      }

      // 0f. Auto-resolve expired Judiciary cases (3-min host report OR 90-sec jury vote)
      const expiredJudiciaryRes = await pool.query<{ id: string; room_id: string; status: string }>(
        `SELECT id, room_id, status FROM room_judiciary_cases
         WHERE (status = 'HOST_REPORT' AND report_expires_at <= NOW())
            OR (status = 'VOTING' AND vote_expires_at IS NOT NULL AND vote_expires_at <= NOW())`
      );
      for (const c of expiredJudiciaryRes.rows) {
        try {
          const reason = c.status === 'HOST_REPORT' ? 'HOST_REPORT_TIMEOUT' : 'VOTE_TIMER_EXPIRED';
          const out = await resolveJudiciaryCase(c.room_id, c.id, reason);
          if (out.resolved) {
            await broadcastRoomUpdate(io, c.room_id, { type: 'judiciary:resolved', payload: out });
          }
        } catch (err) {
          console.error('[Ticker] Judiciary expiry error:', err);
        }
      }

      // 1. Resolve any expired lots
      const expiredRes = await pool.query<{ room_id: string; lot_id: string }>(
        `SELECT r.id AS room_id, l.id AS lot_id
         FROM auction_rooms r
         JOIN room_auction_lots l ON l.id = r.current_lot_id
         WHERE r.status = 'LIVE'
           AND l.status IN ('ACTIVE', 'RTM_DECISION', 'RTM_COUNTER_BID', 'RTM_FINAL_MATCH')
           AND l.timer_expires_at IS NOT NULL
           AND l.timer_expires_at <= NOW()`
      );

      for (const row of expiredRes.rows) {
        try {
          const ev = await resolveExpiredOrHammerLot(row.room_id, row.lot_id);
          await handleResolutionBroadcast(io, row.room_id, ev);
        } catch (err) {
          console.error('[Ticker] Expiry error:', err);
        }
      }

      // 2. Run AI bidder turns
      await runAiStepForActiveRooms(io);
    } catch (err) {
      console.error('[Ticker] Loop error:', err);
    }
  }, 800);
}
