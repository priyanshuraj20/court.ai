import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import type { DocumentStatus, TranscriptStatus } from '@court-ai/shared-types';
import { getEnv } from './env.js';
import { logger } from './logger.js';
import { verifyAccessToken } from '../utils/crypto.js';

let io: SocketIOServer | null = null;

export interface DocumentStatusEvent {
  documentId: string;
  caseId: string | null;
  status: DocumentStatus;
  attemptCount: number;
  errorMessageSafe: string | null;
}

export interface TranscriptStatusEvent {
  transcriptId: string;
  hearingId: string;
  status: TranscriptStatus;
  attemptCount: number;
  errorMessageSafe: string | null;
}

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  const env = getEnv();
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.CORS_ORIGIN,
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token =
      typeof socket.handshake.auth?.token === 'string'
        ? socket.handshake.auth.token
        : undefined;
    if (!token) {
      next(new Error('Unauthorized'));
      return;
    }
    try {
      const payload = verifyAccessToken(token);
      socket.data.userId = payload.sub;
      socket.data.courtId = payload.courtId;
      socket.data.role = payload.role;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const courtId = socket.data.courtId as string | null | undefined;
    if (courtId) {
      void socket.join(`court:${courtId}`);
    }
    logger.debug({ userId: socket.data.userId, courtId }, 'Socket connected');
  });

  return io;
}

export function emitDocumentStatus(courtId: string | null, payload: DocumentStatusEvent): void {
  if (!io || !courtId) return;
  io.to(`court:${courtId}`).emit('document:status', payload);
}

export function emitTranscriptStatus(courtId: string | null, payload: TranscriptStatusEvent): void {
  if (!io || !courtId) return;
  io.to(`court:${courtId}`).emit('hearing:transcript-status', payload);
}

export async function closeSocketServer(): Promise<void> {
  if (!io) return;
  await io.close();
  io = null;
}
