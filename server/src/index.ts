import http from 'http';
import express from 'express';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import { env } from './config/env.js';
import { pool } from './db/pool.js';
import { runMigrations } from './db/migrate.js';
import { syncVerifiedOfficialDataset } from './services/dataImporter.js';
import { createApiRouter } from './routes/api.js';
import { getRoomSnapshot } from './services/roomService.js';
import { broadcastRoomUpdate, startAuctionTicker } from './services/timerManager.js';

async function bootstrap() {
  // Ensure database schema & verified IPL data are ready
  await runMigrations();
  const existingFranchises = await pool.query('SELECT COUNT(*)::int AS cnt FROM franchises');
  if ((existingFranchises.rows[0]?.cnt ?? 0) < 10) {
    await syncVerifiedOfficialDataset();
  }

  const app = express();
  const server = http.createServer(app);

  const io = new SocketIOServer(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  app.use(cors({ origin: '*' }));
  app.use(express.json({ limit: '2mb' }));

  app.use('/api', createApiRouter(io));

  const socketParticipantMap = new Map<string, { roomId: string; participantId: string }>();

  io.on('connection', (socket) => {
    socket.on('room:subscribe', async (payload: { roomId: string; participantId?: string }) => {
      if (!payload?.roomId) return;
      socket.join(payload.roomId);

      if (payload.participantId) {
        socketParticipantMap.set(socket.id, {
          roomId: payload.roomId,
          participantId: payload.participantId,
        });
        await pool.query(
          'UPDATE room_participants SET is_connected = TRUE, last_seen_at = NOW() WHERE id = $1 AND room_id = $2',
          [payload.participantId, payload.roomId]
        );
        await broadcastRoomUpdate(io, payload.roomId);
      } else {
        const snapshot = await getRoomSnapshot(payload.roomId);
        if (snapshot) socket.emit('room:state', snapshot);
      }
    });

    socket.on('disconnect', async () => {
      const info = socketParticipantMap.get(socket.id);
      if (!info) return;
      socketParticipantMap.delete(socket.id);
      try {
        await pool.query(
          'UPDATE room_participants SET is_connected = FALSE, last_seen_at = NOW() WHERE id = $1',
          [info.participantId]
        );
        await broadcastRoomUpdate(io, info.roomId);
      } catch {
        // ignore cleanup error
      }
    });
  });

  startAuctionTicker(io);

  server.listen(env.port, () => {
    console.log(`[Server] IPL Auction Simulator API & Socket.IO listening on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
