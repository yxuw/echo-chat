import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpAdapterHost } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { ChatMessage, RealtimeClientMessage } from '@echochat/shared';
import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocket, WebSocketServer } from 'ws';
import type { JwtPayload } from '../../common/auth/auth.types.js';
import { PrismaService } from '../../common/prisma/prisma.service.js';

type ServerMessage =
  | {
      event: 'message.created';
      payload: ChatMessage;
    }
  | {
      event: 'message.updated';
      payload: ChatMessage;
    }
  | {
      event: 'connected';
      payload: {
        userId: string;
      };
    };

@Injectable()
export class RealtimeService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RealtimeService.name);
  private readonly clients = new Map<string, Set<WebSocket>>();
  private server?: WebSocketServer;

  constructor(
    private readonly adapterHost: HttpAdapterHost,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit() {
    const httpServer = this.adapterHost.httpAdapter.getHttpServer();
    this.server = new WebSocketServer({ noServer: true });

    httpServer.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
      const url = new URL(request.url || '', 'http://localhost');

      if (url.pathname !== '/ws') {
        return;
      }

      const userId = this.verifyRequest(url);

      if (!userId) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }

      this.server?.handleUpgrade(request, socket, head, (client) => {
        this.registerClient(userId, client);
      });
    });
  }

  onModuleDestroy() {
    this.server?.close();
    this.clients.clear();
  }

  emitMessageCreated(userIds: string[], message: ChatMessage) {
    for (const userId of userIds) {
      this.sendToUser(userId, {
        event: 'message.created',
        payload: message,
      });
    }
  }

  emitMessageUpdated(userIds: string[], message: ChatMessage) {
    for (const userId of userIds) {
      this.sendToUser(userId, {
        event: 'message.updated',
        payload: message,
      });
    }
  }

  private verifyRequest(url: URL) {
    const token = url.searchParams.get('token');

    if (!token) {
      return undefined;
    }

    try {
      const payload = this.jwtService.verify<JwtPayload>(token, {
        secret: this.configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
      });

      return payload.tokenType === 'access' ? payload.sub : undefined;
    } catch {
      return undefined;
    }
  }

  private registerClient(userId: string, client: WebSocket) {
    const userClients = this.clients.get(userId) ?? new Set<WebSocket>();
    userClients.add(client);
    this.clients.set(userId, userClients);

    this.send(client, {
      event: 'connected',
      payload: {
        userId,
      },
    });

    client.on('close', () => {
      userClients.delete(client);

      if (userClients.size === 0) {
        this.clients.delete(userId);
      }
    });

    client.on('error', (error) => {
      this.logger.warn(`WebSocket error for user ${userId}: ${error.message}`);
    });

    client.on('message', (raw) => {
      void this.handleClientMessage(userId, raw.toString());
    });
  }

  private async handleClientMessage(userId: string, raw: string) {
    let message: RealtimeClientMessage;

    try {
      message = JSON.parse(raw) as RealtimeClientMessage;
    } catch {
      return;
    }

    if (message.event === 'message.delivered') {
      await this.prisma.messageReceipt.updateMany({
        where: {
          userId,
          messageId: message.payload.messageId,
          deliveredAt: null,
        },
        data: {
          deliveredAt: new Date(),
        },
      });
      return;
    }

    if (message.event === 'message.read') {
      const now = new Date();

      await this.prisma.messageReceipt.updateMany({
        where: {
          userId,
          readAt: null,
          message: {
            conversationId: message.payload.conversationId,
          },
        },
        data: {
          deliveredAt: now,
          readAt: now,
        },
      });

      if (message.payload.messageId) {
        await this.prisma.conversationReadState.upsert({
          where: {
            conversationId_userId: {
              conversationId: message.payload.conversationId,
              userId,
            },
          },
          create: {
            conversationId: message.payload.conversationId,
            userId,
            lastReadAt: now,
            lastReadMessageId: message.payload.messageId,
          },
          update: {
            lastReadAt: now,
            lastReadMessageId: message.payload.messageId,
          },
        });
      }
    }
  }

  private sendToUser(userId: string, message: ServerMessage) {
    const userClients = this.clients.get(userId);

    if (!userClients) {
      return;
    }

    for (const client of userClients) {
      this.send(client, message);
    }
  }

  private send(client: WebSocket, message: ServerMessage) {
    if (client.readyState !== WebSocket.OPEN) {
      return;
    }

    client.send(JSON.stringify(message));
  }
}
