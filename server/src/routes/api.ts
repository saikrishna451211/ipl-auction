import { Router, type Request } from 'express';
import { z } from 'zod';
import type { Server as SocketIOServer } from 'socket.io';
import { checkDatabaseHealth, pool } from '../db/pool.js';
import { env } from '../config/env.js';
import {
  getUserByToken,
  loginWithEmail,
  loginWithGoogleIdToken,
  logoutToken,
  signupWithEmail,
} from '../services/authService.js';
import { importFromExternalProvider } from '../services/dataImporter.js';
import {
  advanceToNextLot,
  assignFranchise,
  autoPickPlayingXi,
  castJudiciaryVote,
  castPoolVote,
  createRoom,
  endAuctionEarly,
  endNominationsPhase,
  endRetentionPhase,
  endTradeWindow,
  finalizePoolVoting,
  getRoomSnapshot,
  getUserAuctionHistory,
  handleRtmCounterBid,
  handleRtmDecision,
  handleRtmFinalMatch,
  initiateBanCase,
  joinRoom,
  loadOfficialRetentionsForRoom,
  openNominations,
  placeBid,
  postChatMessage,
  proposeTrade,
  requeueUnsoldPlayers,
  resolveExpiredOrHammerLot,
  respondToTrade,
  restartAuctionInSameRoom,
  saveFranchiseRetentions,
  savePlayingXi,
  startCurrentPreviewPool,
  startLiveAuction,
  startNominatedBidding,
  startTradeWindow,
  submitFranchiseNominations,
  submitFranchiseRetentions,
  submitJudiciaryReport,
  switchToVotedPool,
  toggleFranchiseAi,
  togglePauseRoom,
  transitionRoomToRetention,
  voteEndTrade,
} from '../services/roomService.js';
import { broadcastRoomUpdate, handleResolutionBroadcast } from '../services/timerManager.js';

function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return null;
}

export function createApiRouter(io: SocketIOServer): Router {
  const router = Router();

  // ======================== EMAIL & GOOGLE AUTHENTICATION ========================
  router.get('/auth/config', (_req, res) => {
    res.json({
      googleEnabled: Boolean(env.googleClientId),
      googleClientId: env.googleClientId || null,
    });
  });

  router.post('/auth/google', async (req, res) => {
    const schema = z.object({ credential: z.string().min(10) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Missing Google ID credential token.' });
      return;
    }
    try {
      const out = await loginWithGoogleIdToken(parsed.data.credential);
      res.json(out);
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Google authentication failed.' });
    }
  });

  router.post('/auth/signup', async (req, res) => {
    const schema = z.object({
      email: z.string().email(),
      displayName: z.string().min(2).max(60),
      password: z.string().min(6).max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid signup input.' });
      return;
    }
    try {
      const out = await signupWithEmail(parsed.data);
      res.status(201).json(out);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Signup failed.' });
    }
  });

  router.post('/auth/login', async (req, res) => {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid email and password.' });
      return;
    }
    try {
      const out = await loginWithEmail(parsed.data);
      res.json(out);
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Login failed.' });
    }
  });

  router.get('/auth/me', async (req, res) => {
    const user = await getUserByToken(extractBearerToken(req));
    if (!user) {
      res.status(401).json({ error: 'Not authenticated.' });
      return;
    }
    res.json({ user });
  });

  router.post('/auth/logout', async (req, res) => {
    await logoutToken(extractBearerToken(req));
    res.json({ ok: true });
  });

  router.get('/users/me/history', async (req, res) => {
    const user = await getUserByToken(extractBearerToken(req));
    if (!user) {
      res.status(401).json({ error: 'Not authenticated.' });
      return;
    }
    const history = await getUserAuctionHistory(user.id);
    res.json({ history });
  });

  router.get('/health', async (_req, res) => {
    const db = await checkDatabaseHealth();
    res.json({
      ok: db.ok,
      database: db,
      integrations: {
        supabase: Boolean(env.supabaseUrl && (env.supabaseServiceRoleKey || env.supabaseAnonKey)),
        cricapi: Boolean(env.cricApiKey),
        roanuz: Boolean(env.roanuzProjectKey && env.roanuzApiKey),
        rapidapi: Boolean(env.rapidApiCricketKey),
      },
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/franchises', async (_req, res) => {
    const result = await pool.query('SELECT * FROM franchises ORDER BY code ASC');
    res.json({ franchises: result.rows });
  });

  router.get('/rulesets', async (_req, res) => {
    const [rulesRes, snapsRes] = await Promise.all([
      pool.query('SELECT * FROM season_rulesets ORDER BY season_year DESC, auction_type ASC'),
      pool.query('SELECT * FROM season_franchise_snapshots ORDER BY season_year DESC, franchise_code ASC'),
    ]);
    res.json({
      rulesets: rulesRes.rows.map((r) => ({
        ...r,
        base_purse_cr: Number(r.base_purse_cr),
        match_fee_lakhs: Number(r.match_fee_lakhs),
      })),
      snapshots: snapsRes.rows.map((s) => ({
        ...s,
        total_purse_cr: Number(s.total_purse_cr),
        retained_spent_cr: Number(s.retained_spent_cr),
        remaining_purse_cr: Number(s.remaining_purse_cr),
      })),
    });
  });

  router.get('/players', async (req, res) => {
    const season = Number(req.query.season || 2025);
    const search = String(req.query.search || '').trim();
    const role = String(req.query.role || '').trim();
    const franchise = String(req.query.franchise || '').trim();
    const status = String(req.query.status || '').trim();

    const params: unknown[] = [season];
    const where: string[] = ['sp.season_year = $1'];

    if (search) {
      params.push(`%${search}%`);
      where.push(`(p.name ILIKE $${params.length} OR p.nationality ILIKE $${params.length})`);
    }
    if (role) {
      params.push(role);
      where.push(`p.playing_role = $${params.length}`);
    }
    if (franchise) {
      params.push(franchise);
      where.push(`(sp.previous_franchise_code = $${params.length} OR sp.current_franchise_code = $${params.length})`);
    }
    if (status) {
      params.push(status);
      where.push(`sp.pre_auction_status = $${params.length}`);
    }

    const result = await pool.query(
      `SELECT p.id, p.slug, p.name, p.nationality, p.is_overseas, p.playing_role,
              p.batting_style, p.bowling_style, p.photo_url, p.stats_json,
              sp.season_year, sp.previous_franchise_code, sp.current_franchise_code,
              sp.pre_auction_status, sp.retention_price_cr, sp.base_price_cr,
              sp.auction_set, sp.set_order, sp.is_capped,
              sp.source_name, sp.source_url, sp.last_updated
       FROM season_player_pools sp
       JOIN players p ON p.id = sp.player_id
       WHERE ${where.join(' AND ')}
       ORDER BY sp.set_order ASC, p.name ASC`,
      params
    );

    const histRes = await pool.query(
      `SELECT h.* FROM historical_auction_records h
       WHERE h.player_id = ANY($1::uuid[])
       ORDER BY h.season_year DESC`,
      [result.rows.map((r) => r.id)]
    );

    const histByPlayer = new Map<string, unknown[]>();
    for (const h of histRes.rows) {
      const arr = histByPlayer.get(h.player_id) || [];
      arr.push({
        ...h,
        base_price_cr: h.base_price_cr ? Number(h.base_price_cr) : null,
        final_price_cr: Number(h.final_price_cr),
      });
      histByPlayer.set(h.player_id, arr);
    }

    res.json({
      season,
      players: result.rows.map((r) => ({
        ...r,
        base_price_cr: Number(r.base_price_cr),
        retention_price_cr: r.retention_price_cr ? Number(r.retention_price_cr) : null,
        history: histByPlayer.get(r.id) || [],
      })),
    });
  });

  router.get('/imports/logs', async (_req, res) => {
    const result = await pool.query(
      'SELECT * FROM data_import_logs ORDER BY created_at DESC LIMIT 25'
    );
    res.json({ logs: result.rows });
  });

  router.post('/imports/sync', async (req, res) => {
    const schema = z.object({
      provider: z.enum(['OFFICIAL_SNAPSHOT', 'CRICAPI', 'ROANUZ', 'CUSTOM_JSON_FEED']),
      seasonYear: z.number().int().optional(),
      customFeedUrl: z.string().url().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid import payload' });
      return;
    }
    const result = await importFromExternalProvider(
      parsed.data.provider,
      parsed.data.seasonYear,
      parsed.data.customFeedUrl
    );
    res.json(result);
  });

  router.post('/rooms', async (req, res) => {
    const schema = z.object({
      title: z.string().min(1).max(140),
      hostDisplayName: z.string().min(1).max(60),
      auctionType: z.enum(['MEGA', 'MINI', 'CUSTOM']),
      seasonYear: z.number().int().min(2008).max(2030),
      rulesMode: z.enum(['OFFICIAL', 'CUSTOM']),
      hostFranchiseCode: z.string().nullable().optional(),
      customConfig: z.record(z.unknown()).optional(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid room config' });
      return;
    }

    try {
      const authUser = await getUserByToken(extractBearerToken(req));
      const created = await createRoom({
        ...parsed.data,
        hostUserId: authUser?.id || null,
      });
      const snapshot = await getRoomSnapshot(created.roomId);
      res.status(201).json({ ...created, snapshot });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create room' });
    }
  });

  router.post('/rooms/join', async (req, res) => {
    const schema = z.object({
      roomCode: z.string().min(3).max(12),
      displayName: z.string().min(1).max(60),
      sessionToken: z.string().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid join request' });
      return;
    }

    try {
      const authUser = await getUserByToken(extractBearerToken(req));
      const joined = await joinRoom(
        parsed.data.roomCode,
        parsed.data.displayName,
        parsed.data.sessionToken,
        authUser?.id || null
      );
      await broadcastRoomUpdate(io, joined.roomId, {
        type: 'participant:joined',
        payload: { participantId: joined.participantId, displayName: parsed.data.displayName },
      });
      const snapshot = await getRoomSnapshot(joined.roomId);
      res.json({ ...joined, snapshot });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Unable to join room' });
    }
  });

  router.get('/rooms/:codeOrId', async (req, res) => {
    const snapshot = await getRoomSnapshot(req.params.codeOrId);
    if (!snapshot) {
      res.status(404).json({ error: 'Auction room not found.' });
      return;
    }
    res.json(snapshot);
  });

  router.post('/rooms/:roomId/assign-franchise', async (req, res) => {
    const schema = z.object({
      actorParticipantId: z.string().uuid(),
      targetParticipantId: z.string().uuid(),
      franchiseCode: z.string().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid franchise assignment payload.' });
      return;
    }

    try {
      await assignFranchise(
        req.params.roomId,
        parsed.data.actorParticipantId,
        parsed.data.targetParticipantId,
        parsed.data.franchiseCode
      );
      await broadcastRoomUpdate(io, req.params.roomId);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to assign franchise' });
    }
  });

  router.post('/rooms/:roomId/toggle-ai', async (req, res) => {
    const schema = z.object({
      hostParticipantId: z.string().uuid(),
      franchiseCode: z.string(),
      enabled: z.boolean(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid AI toggle payload.' });
      return;
    }

    try {
      await toggleFranchiseAi(
        req.params.roomId,
        parsed.data.hostParticipantId,
        parsed.data.franchiseCode,
        parsed.data.enabled
      );
      await broadcastRoomUpdate(io, req.params.roomId);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to toggle AI' });
    }
  });

  router.post('/rooms/:roomId/phase/retention', async (req, res) => {
    const schema = z.object({
      hostParticipantId: z.string().uuid(),
      durationSeconds: z.number().int().min(30).max(1800).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }
    try {
      const out = await transitionRoomToRetention(
        req.params.roomId,
        parsed.data.hostParticipantId,
        parsed.data.durationSeconds ?? 300
      );
      await broadcastRoomUpdate(io, req.params.roomId);
      res.json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to open retention phase' });
    }
  });

  router.post('/rooms/:roomId/phase/end-retention', async (req, res) => {
    const schema = z.object({ hostParticipantId: z.string().uuid() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }
    try {
      const out = await endRetentionPhase(req.params.roomId, parsed.data.hostParticipantId);
      await broadcastRoomUpdate(io, req.params.roomId, { type: 'trade:started', payload: out });
      res.json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to end retention phase' });
    }
  });

  router.post('/rooms/:roomId/retentions/submit', async (req, res) => {
    const schema = z.object({
      actorParticipantId: z.string().uuid(),
      franchiseCode: z.string(),
      retentions: z
        .array(
          z.object({
            playerId: z.string().uuid(),
            requestedSalaryCr: z.number().positive().nullable().optional(),
          })
        )
        .optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid submit retentions payload.' });
      return;
    }
    try {
      const out = await submitFranchiseRetentions(
        req.params.roomId,
        parsed.data.actorParticipantId,
        parsed.data.franchiseCode,
        parsed.data.retentions
      );
      await broadcastRoomUpdate(
        io,
        req.params.roomId,
        out.movedToTrading ? { type: 'trade:started', payload: { reason: 'ALL_RETENTIONS_SUBMITTED' } } : undefined
      );
      res.json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to submit retentions' });
    }
  });

  router.post('/rooms/:roomId/end-auction', async (req, res) => {
    const schema = z.object({ hostParticipantId: z.string().uuid() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }
    try {
      const out = await endAuctionEarly(req.params.roomId, parsed.data.hostParticipantId);
      await broadcastRoomUpdate(io, req.params.roomId, { type: 'auction:completed', payload: out });
      res.json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to end auction' });
    }
  });

  router.post('/rooms/:roomId/retentions', async (req, res) => {
    const schema = z.object({
      actorParticipantId: z.string().uuid(),
      franchiseCode: z.string(),
      retentions: z.array(
        z.object({
          playerId: z.string().uuid(),
          requestedSalaryCr: z.number().positive().nullable().optional(),
        })
      ),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid retentions payload.' });
      return;
    }
    try {
      await saveFranchiseRetentions(
        req.params.roomId,
        parsed.data.actorParticipantId,
        parsed.data.franchiseCode,
        parsed.data.retentions
      );
      await broadcastRoomUpdate(io, req.params.roomId);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save retentions' });
    }
  });

  router.post('/rooms/:roomId/retentions/load-official', async (req, res) => {
    const schema = z.object({
      actorParticipantId: z.string().uuid(),
      franchiseCode: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }
    try {
      await loadOfficialRetentionsForRoom(
        req.params.roomId,
        parsed.data.actorParticipantId,
        parsed.data.franchiseCode
      );
      await broadcastRoomUpdate(io, req.params.roomId);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to load official retentions' });
    }
  });

  router.post('/rooms/:roomId/start', async (req, res) => {
    const schema = z.object({ hostParticipantId: z.string().uuid() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }
    try {
      const started = await startLiveAuction(req.params.roomId, parsed.data.hostParticipantId);
      await broadcastRoomUpdate(io, req.params.roomId, {
        type: 'auction:started',
        payload: started,
      });
      res.json({ ok: true, ...started });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to start auction' });
    }
  });

  router.post('/rooms/:roomId/bid', async (req, res) => {
    const schema = z.object({
      participantId: z.string().uuid(),
      franchiseCode: z.string(),
      bidAmountCr: z.number().positive().optional(),
      allowCustomAmount: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid bid payload.' });
      return;
    }

    try {
      const result = await placeBid({
        roomId: req.params.roomId,
        participantId: parsed.data.participantId,
        franchiseCode: parsed.data.franchiseCode,
        bidAmountCr: parsed.data.bidAmountCr,
        allowCustomAmount: parsed.data.allowCustomAmount,
      });
      await broadcastRoomUpdate(io, req.params.roomId, { type: 'bid:placed', payload: result });
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Bid rejected' });
    }
  });

  router.post('/rooms/:roomId/hammer', async (req, res) => {
    const schema = z.object({
      hostParticipantId: z.string().uuid(),
      lotId: z.string().uuid(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid hammer request' });
      return;
    }
    try {
      const ev = await resolveExpiredOrHammerLot(
        req.params.roomId,
        parsed.data.lotId,
        parsed.data.hostParticipantId
      );
      await handleResolutionBroadcast(io, req.params.roomId, ev);
      res.json({ ok: true, event: ev });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Hammer failed' });
    }
  });

  router.post('/rooms/:roomId/next-lot', async (req, res) => {
    const schema = z.object({ hostParticipantId: z.string().uuid() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }
    try {
      const next = await advanceToNextLot(req.params.roomId, parsed.data.hostParticipantId);
      await broadcastRoomUpdate(io, req.params.roomId, { type: 'lot:activated', payload: next });
      res.json({ ok: true, ...next });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Cannot advance lot' });
    }
  });

  router.post('/rooms/:roomId/pause', async (req, res) => {
    const schema = z.object({
      hostParticipantId: z.string().uuid(),
      pause: z.boolean(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid pause payload' });
      return;
    }
    try {
      await togglePauseRoom(req.params.roomId, parsed.data.hostParticipantId, parsed.data.pause);
      await broadcastRoomUpdate(io, req.params.roomId);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Pause failed' });
    }
  });

  router.post('/rooms/:roomId/requeue-unsold', async (req, res) => {
    const schema = z.object({
      hostParticipantId: z.string().uuid(),
      playerIds: z.array(z.string().uuid()).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid requeue request' });
      return;
    }
    try {
      const out = await requeueUnsoldPlayers(
        req.params.roomId,
        parsed.data.hostParticipantId,
        parsed.data.playerIds
      );
      await broadcastRoomUpdate(io, req.params.roomId);
      res.json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Requeue failed' });
    }
  });

  router.post('/rooms/:roomId/rtm/decision', async (req, res) => {
    const schema = z.object({
      participantId: z.string().uuid(),
      franchiseCode: z.string(),
      invokeRtm: z.boolean(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid RTM decision' });
      return;
    }
    try {
      const ev = await handleRtmDecision(
        req.params.roomId,
        parsed.data.participantId,
        parsed.data.franchiseCode,
        parsed.data.invokeRtm
      );
      await handleResolutionBroadcast(io, req.params.roomId, ev);
      res.json({ ok: true, event: ev });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'RTM decision failed' });
    }
  });

  router.post('/rooms/:roomId/rtm/counter-bid', async (req, res) => {
    const schema = z.object({
      participantId: z.string().uuid(),
      franchiseCode: z.string(),
      raisedBidCr: z.number().positive().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid RTM counter-bid' });
      return;
    }
    try {
      const ev = await handleRtmCounterBid(
        req.params.roomId,
        parsed.data.participantId,
        parsed.data.franchiseCode,
        parsed.data.raisedBidCr
      );
      await handleResolutionBroadcast(io, req.params.roomId, ev);
      res.json({ ok: true, event: ev });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'RTM counter-bid failed' });
    }
  });

  router.post('/rooms/:roomId/rtm/final-match', async (req, res) => {
    const schema = z.object({
      participantId: z.string().uuid(),
      franchiseCode: z.string(),
      acceptMatch: z.boolean(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid RTM match decision' });
      return;
    }
    try {
      const ev = await handleRtmFinalMatch(
        req.params.roomId,
        parsed.data.participantId,
        parsed.data.franchiseCode,
        parsed.data.acceptMatch
      );
      await handleResolutionBroadcast(io, req.params.roomId, ev);
      res.json({ ok: true, event: ev });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'RTM match failed' });
    }
  });

  router.post('/rooms/:roomId/trades/start', async (req, res) => {
    const schema = z.object({
      hostParticipantId: z.string().uuid(),
      durationSeconds: z.number().int().min(30).max(900).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid trade start payload.' });
      return;
    }
    try {
      const out = await startTradeWindow(
        req.params.roomId,
        parsed.data.hostParticipantId,
        parsed.data.durationSeconds
      );
      await broadcastRoomUpdate(io, req.params.roomId, { type: 'trade:started', payload: out });
      res.json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to open Trade Window' });
    }
  });

  router.post('/rooms/:roomId/trades/end', async (req, res) => {
    const schema = z.object({ hostParticipantId: z.string().uuid() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }
    try {
      const out = await endTradeWindow(req.params.roomId, parsed.data.hostParticipantId);
      await broadcastRoomUpdate(io, req.params.roomId, { type: 'trade:ended', payload: { reason: 'HOST' } });
      res.json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to end Trade Window' });
    }
  });

  router.post('/rooms/:roomId/trades/vote-end', async (req, res) => {
    const schema = z.object({ participantId: z.string().uuid() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid vote payload' });
      return;
    }
    try {
      const out = await voteEndTrade(req.params.roomId, parsed.data.participantId);
      await broadcastRoomUpdate(io, req.params.roomId, {
        type: out.endedByMajority ? 'trade:ended' : 'trade:vote_updated',
        payload: out,
      });
      res.json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Vote failed' });
    }
  });

  router.post('/rooms/:roomId/trades/propose', async (req, res) => {
    const schema = z.object({
      actorParticipantId: z.string().uuid(),
      proposerFranchiseCode: z.string(),
      targetFranchiseCode: z.string(),
      tradeType: z.enum(['ALL_CASH', 'PLAYER_SWAP']),
      offeredPlayerId: z.string().uuid().nullable().optional(),
      requestedPlayerId: z.string().uuid(),
      cashAdjustmentCr: z.number().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid trade proposal payload.' });
      return;
    }
    try {
      const out = await proposeTrade(req.params.roomId, parsed.data.actorParticipantId, parsed.data);
      await broadcastRoomUpdate(io, req.params.roomId, { type: 'trade:proposed', payload: out });
      res.json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Trade proposal failed' });
    }
  });

  router.post('/rooms/:roomId/trades/respond', async (req, res) => {
    const schema = z.object({
      actorParticipantId: z.string().uuid(),
      tradeId: z.string().uuid(),
      accept: z.boolean(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid trade response payload.' });
      return;
    }
    try {
      const out = await respondToTrade(
        req.params.roomId,
        parsed.data.actorParticipantId,
        parsed.data.tradeId,
        parsed.data.accept
      );
      await broadcastRoomUpdate(io, req.params.roomId, { type: 'trade:resolved', payload: out });
      res.json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Trade response failed' });
    }
  });

  router.post('/rooms/:roomId/pool-vote', async (req, res) => {
    const schema = z.object({
      participantId: z.string().uuid(),
      auctionSet: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid pool vote payload.' });
      return;
    }
    try {
      const out = await castPoolVote(req.params.roomId, parsed.data.participantId, parsed.data.auctionSet);
      await broadcastRoomUpdate(io, req.params.roomId, {
        type: out.finalized ? 'pool:preview' : 'pool:vote_updated',
        payload: out,
      });
      res.json(out);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Pool vote failed' });
    }
  });

  router.post('/rooms/:roomId/pool-switch', async (req, res) => {
    const schema = z.object({ hostParticipantId: z.string().uuid() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }
    try {
      const out = await switchToVotedPool(req.params.roomId, parsed.data.hostParticipantId);
      await broadcastRoomUpdate(io, req.params.roomId, { type: 'lot:activated', payload: out });
      res.json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Pool switch failed' });
    }
  });

  // ======================== NOMINATIONS WINDOW ========================
  router.post('/rooms/:roomId/nominations/open', async (req, res) => {
    const schema = z.object({
      hostParticipantId: z.string().uuid(),
      durationSeconds: z.number().int().min(10).max(1800).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid open nominations payload.' });
      return;
    }
    try {
      const out = await openNominations(
        req.params.roomId,
        parsed.data.hostParticipantId,
        parsed.data.durationSeconds ?? 360
      );
      await broadcastRoomUpdate(io, req.params.roomId, { type: 'nominations:opened', payload: out });
      res.json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to open nominations.' });
    }
  });

  router.post('/rooms/:roomId/nominations/submit', async (req, res) => {
    const schema = z.object({
      actorParticipantId: z.string().uuid(),
      franchiseCode: z.string(),
      playerIds: z.array(z.string().uuid()),
      submitAndLock: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid submit nominations payload.' });
      return;
    }
    try {
      const out = await submitFranchiseNominations(
        req.params.roomId,
        parsed.data.actorParticipantId,
        parsed.data.franchiseCode,
        parsed.data.playerIds,
        parsed.data.submitAndLock ?? true
      );
      await broadcastRoomUpdate(
        io,
        req.params.roomId,
        out.movedToReady
          ? { type: 'nominations:ready', payload: { reason: 'ALL_SUBMITTED' } }
          : undefined
      );
      res.json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to submit nominations.' });
    }
  });

  router.post('/rooms/:roomId/nominations/end', async (req, res) => {
    const schema = z.object({ hostParticipantId: z.string().uuid() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid end nominations payload.' });
      return;
    }
    try {
      const out = await endNominationsPhase(req.params.roomId, parsed.data.hostParticipantId);
      await broadcastRoomUpdate(io, req.params.roomId, {
        type: 'nominations:ready',
        payload: { reason: 'HOST_ENDED', ...out },
      });
      res.json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to end nominations.' });
    }
  });

  router.post('/rooms/:roomId/nominations/start', async (req, res) => {
    const schema = z.object({ hostParticipantId: z.string().uuid() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid start nominated bidding payload.' });
      return;
    }
    try {
      const out = await startNominatedBidding(req.params.roomId, parsed.data.hostParticipantId);
      await broadcastRoomUpdate(io, req.params.roomId, { type: 'lot:activated', payload: out });
      res.json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to start nominated bidding.' });
    }
  });

  // ======================== PLAYING XI & TEAM ANALYZER ========================
  router.post('/rooms/:roomId/playing-xi', async (req, res) => {
    const schema = z.object({
      actorParticipantId: z.string().uuid(),
      franchiseCode: z.string(),
      playerIds: z.array(z.string().uuid()),
      captainPlayerId: z.string().uuid().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid Playing XI payload.' });
      return;
    }
    try {
      const out = await savePlayingXi(
        req.params.roomId,
        parsed.data.actorParticipantId,
        parsed.data.franchiseCode,
        parsed.data.playerIds,
        parsed.data.captainPlayerId ?? null,
        'MANUAL'
      );
      await broadcastRoomUpdate(io, req.params.roomId);
      res.json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save Playing XI.' });
    }
  });

  router.post('/rooms/:roomId/playing-xi/ai', async (req, res) => {
    const schema = z.object({
      actorParticipantId: z.string().uuid(),
      franchiseCode: z.string(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid AI Playing XI payload.' });
      return;
    }
    try {
      const out = await autoPickPlayingXi(
        req.params.roomId,
        parsed.data.actorParticipantId,
        parsed.data.franchiseCode
      );
      await broadcastRoomUpdate(io, req.params.roomId);
      res.json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to AI-pick Playing XI.' });
    }
  });

  // ======================== LIVE ROOM CHAT ========================
  router.post('/rooms/:roomId/chat', async (req, res) => {
    const schema = z.object({
      participantId: z.string().uuid(),
      messageType: z.enum(['TEXT', 'VOICE', 'EMOJI', 'GIF', 'STICKER']),
      content: z.string().max(1000).optional(),
      mediaData: z.string().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid chat message payload.' });
      return;
    }
    try {
      const msg = await postChatMessage(req.params.roomId, parsed.data.participantId, parsed.data);
      io.to(req.params.roomId).emit('chat:message', msg);
      res.json({ ok: true, message: msg });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to post chat message.' });
    }
  });

  // ======================== POOL VOTING & 2-MIN POOL PREVIEW ========================
  router.post('/rooms/:roomId/pool-voting/finalize', async (req, res) => {
    const schema = z.object({ hostParticipantId: z.string().uuid() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }
    try {
      const out = await finalizePoolVoting(req.params.roomId, parsed.data.hostParticipantId);
      await broadcastRoomUpdate(io, req.params.roomId, { type: 'pool:preview', payload: out });
      res.json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Finalize pool vote failed' });
    }
  });

  router.post('/rooms/:roomId/pool-preview/start', async (req, res) => {
    const schema = z.object({ hostParticipantId: z.string().uuid() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }
    try {
      const out = await startCurrentPreviewPool(req.params.roomId, parsed.data.hostParticipantId);
      await broadcastRoomUpdate(io, req.params.roomId, { type: 'lot:activated', payload: out });
      res.json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Start pool bidding failed' });
    }
  });

  // ======================== RESTART AUCTION IN SAME ROOM ========================
  router.post('/rooms/:roomId/restart-same-room', async (req, res) => {
    const schema = z.object({
      hostParticipantId: z.string().uuid(),
      auctionType: z.enum(['MEGA', 'MINI', 'CUSTOM']).optional(),
      seasonYear: z.number().int().min(2008).max(2030).optional(),
      rulesMode: z.enum(['OFFICIAL', 'CUSTOM']).optional(),
      customConfig: z.record(z.unknown()).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid restart payload.' });
      return;
    }
    try {
      const out = await restartAuctionInSameRoom(req.params.roomId, parsed.data.hostParticipantId, {
        auctionType: parsed.data.auctionType,
        seasonYear: parsed.data.seasonYear,
        rulesMode: parsed.data.rulesMode,
        customConfig: parsed.data.customConfig,
      });
      await broadcastRoomUpdate(io, req.params.roomId, { type: 'room:restarted', payload: out });
      res.json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to restart auction' });
    }
  });

  // ======================== JUDICIARY ROOM (HOST BAN & JURY POLL) ========================
  router.post('/rooms/:roomId/judiciary/initiate', async (req, res) => {
    const schema = z.object({
      hostParticipantId: z.string().uuid(),
      targetParticipantId: z.string().uuid(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid judiciary initiation payload.' });
      return;
    }
    try {
      const jCase = await initiateBanCase(
        req.params.roomId,
        parsed.data.hostParticipantId,
        parsed.data.targetParticipantId
      );
      await broadcastRoomUpdate(io, req.params.roomId, { type: 'judiciary:opened', payload: jCase });
      res.json({ ok: true, case: jCase });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to initiate ban case' });
    }
  });

  router.post('/rooms/:roomId/judiciary/:caseId/submit-report', async (req, res) => {
    const schema = z.object({
      hostParticipantId: z.string().uuid(),
      reportText: z.string().max(2000).optional(),
      reportVoiceData: z.string().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid report payload.' });
      return;
    }
    try {
      const jCase = await submitJudiciaryReport(
        req.params.roomId,
        req.params.caseId,
        parsed.data.hostParticipantId,
        parsed.data
      );
      await broadcastRoomUpdate(io, req.params.roomId, { type: 'judiciary:voting', payload: jCase });
      res.json({ ok: true, case: jCase });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to submit report' });
    }
  });

  router.post('/rooms/:roomId/judiciary/:caseId/vote', async (req, res) => {
    const schema = z.object({
      participantId: z.string().uuid(),
      vote: z.enum(['SUPPORT', 'OPPOSE']),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid judiciary vote payload.' });
      return;
    }
    try {
      const out = await castJudiciaryVote(
        req.params.roomId,
        req.params.caseId,
        parsed.data.participantId,
        parsed.data.vote
      );
      await broadcastRoomUpdate(
        io,
        req.params.roomId,
        out.resolved
          ? { type: 'judiciary:resolved', payload: out.resolution }
          : { type: 'judiciary:vote_cast', payload: out }
      );
      res.json(out);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to cast vote' });
    }
  });

  router.get('/rooms/:roomId/export/csv', async (req, res) => {
    const snapshot = await getRoomSnapshot(req.params.roomId);
    if (!snapshot) {
      res.status(404).json({ error: 'Room not found.' });
      return;
    }

    const lines: string[] = [
      'Category,Franchise,Player Name,Nationality,Overseas,Role,Base Price (Cr),Final Price (Cr),Acquisition Method',
    ];

    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

    for (const r of snapshot.retentions) {
      lines.push(
        [
          'RETAINED',
          r.franchise_code,
          r.name,
          r.nationality,
          r.is_overseas ? 'Yes' : 'No',
          r.playing_role,
          '-',
          r.deduction_cr.toFixed(2),
          'RETENTION',
        ]
          .map(esc)
          .join(',')
      );
    }

    for (const s of snapshot.soldLots) {
      lines.push(
        [
          'SOLD',
          s.winning_franchise_code,
          s.name,
          s.nationality,
          s.is_overseas ? 'Yes' : 'No',
          s.playing_role,
          s.base_price_cr.toFixed(2),
          s.final_price_cr.toFixed(2),
          s.acquisition_method,
        ]
          .map(esc)
          .join(',')
      );
    }

    for (const u of snapshot.unsoldLots) {
      lines.push(
        [
          'UNSOLD',
          '-',
          u.name,
          u.nationality,
          u.is_overseas ? 'Yes' : 'No',
          u.playing_role,
          u.base_price_cr.toFixed(2),
          '0.00',
          'UNSOLD',
        ]
          .map(esc)
          .join(',')
      );
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="IPL_${snapshot.room.season_year}_${snapshot.room.room_code}_Results.csv"`
    );
    res.send(lines.join('\n'));
  });

  return router;
}
