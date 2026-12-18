import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { PinoLogger } from 'nestjs-pino';
import { Subscription } from 'rxjs';
import type { Server, Socket } from 'socket.io';
import { Repository } from 'typeorm';
import type { AuthenticatedUser, JwtAccessPayload } from '../../common/auth/auth.types';
import type { AuthConfig } from '../../config/configuration';
import { OrganizationMemberEntity } from '../../database/entities/identity.entities';
import { GenerationJobEntity } from '../../database/entities/media-generation.entities';
import { sanitizeSvgCanvasLayers } from '../media-generation/studio-helpers.util';
import { RedisService } from '../redis/redis.service';
import { RealtimeBusService } from './realtime-bus.service';

interface AuthedSocket extends Socket {
  data: {
    user?: AuthenticatedUser;
  };
}

export function buildOrgRoom(organizationId: string): string {
  return `org:${organizationId}`;
}

export function buildOrgJobRoom(organizationId: string, jobId: string): string {
  return `org:${organizationId}:job:${jobId}`;
}

@WebSocketGateway({
  namespace: '/ws',
  cors: {
    origin: [
      process.env.FRONTEND_URL || 'http://localhost:3000',
      process.env.APP_URL || 'http://localhost:3000',
    ],
    credentials: true,
  },
})
export class RealtimeGateway
  implements OnGatewayConnection, OnGatewayDisconnect, OnModuleInit, OnModuleDestroy
{
  @WebSocketServer()
  server!: Server;

  private readonly authConfig: AuthConfig;
  private busSub: Subscription | null = null;
  private readonly onlineUsersByOrg = new Map<string, Set<string>>();

  constructor(
    private readonly jwtService: JwtService,
    private readonly redisService: RedisService,
    private readonly realtimeBus: RealtimeBusService,
    @InjectRepository(OrganizationMemberEntity)
    private readonly memberRepo: Repository<OrganizationMemberEntity>,
    @InjectRepository(GenerationJobEntity)
    private readonly jobRepo: Repository<GenerationJobEntity>,
    private readonly logger: PinoLogger,
    configService: ConfigService,
  ) {
    this.logger.setContext(RealtimeGateway.name);
    this.authConfig = configService.getOrThrow<AuthConfig>('auth');
  }

  onModuleInit(): void {
    this.busSub = this.realtimeBus.observeAll().subscribe((event) => {
      if (!this.server || !event.organizationId) return;
      this.server.to(buildOrgRoom(event.organizationId)).emit(event.event, event);
      if (event.generationJobId) {
        this.server
          .to(buildOrgJobRoom(event.organizationId, event.generationJobId))
          .emit(event.event, event);
      }
    });
  }

  onModuleDestroy(): void {
    this.busSub?.unsubscribe();
  }

  async handleConnection(client: AuthedSocket): Promise<void> {
    const token = this.extractToken(client);
    if (!token) {
      client.disconnect(true);
      return;
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtAccessPayload>(token, {
        secret: this.authConfig.accessSecret,
      });

      if (payload.type !== 'access' || !payload.sub || !payload.sid) {
        client.disconnect(true);
        return;
      }

      if (await this.isSessionRevoked(payload.sid)) {
        client.disconnect(true);
        return;
      }

      client.data.user = {
        id: payload.sub,
        email: payload.email,
        fullName: payload.fullName,
        systemRole: payload.systemRole,
        sessionId: payload.sid,
      };

      client.emit('connected', { userId: payload.sub, socketId: client.id });
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(client: AuthedSocket): void {
    const userId = client.data.user?.id;
    if (!userId) return;

    for (const [orgId, users] of this.onlineUsersByOrg.entries()) {
      if (users.delete(userId)) {
        this.server?.to(buildOrgRoom(orgId)).emit('presence:update', {
          organizationId: orgId,
          onlineUserIds: Array.from(users),
        });
      }
    }
  }

  @SubscribeMessage('join:workspace')
  async handleJoinWorkspace(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: { organizationId?: string },
  ) {
    const user = client.data.user;
    const organizationId = body?.organizationId?.trim();
    if (!user || !organizationId) {
      return { ok: false, error: 'Missing organizationId' };
    }

    if (await this.isSessionRevoked(user.sessionId)) {
      client.disconnect(true);
      return { ok: false, error: 'Session revoked' };
    }

    const member = await this.verifyMembership(organizationId, user.id);
    if (!member) {
      return { ok: false, error: 'Forbidden' };
    }

    const room = buildOrgRoom(organizationId);
    await client.join(room);

    const set = this.onlineUsersByOrg.get(organizationId) ?? new Set<string>();
    set.add(user.id);
    this.onlineUsersByOrg.set(organizationId, set);

    this.server.to(room).emit('presence:update', {
      organizationId,
      onlineUserIds: Array.from(set),
    });

    return { ok: true, room, role: member.role };
  }

  @SubscribeMessage('join:job')
  async handleJoinJob(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: { organizationId?: string; jobId?: string },
  ) {
    const user = client.data.user;
    const organizationId = body?.organizationId?.trim();
    const jobId = body?.jobId?.trim();
    if (!user || !organizationId || !jobId) {
      return { ok: false, error: 'Missing organizationId or jobId' };
    }

    if (await this.isSessionRevoked(user.sessionId)) {
      client.disconnect(true);
      return { ok: false, error: 'Session revoked' };
    }

    const member = await this.verifyMembership(organizationId, user.id);
    if (!member) {
      return { ok: false, error: 'Forbidden' };
    }

    const snapshot = await this.jobRepo
      .findOne({ where: { id: jobId, organizationId } })
      .catch(() => null);

    if (!snapshot || snapshot.organizationId !== organizationId) {
      return { ok: false, error: 'Job not found in workspace' };
    }

    const jobRoom = buildOrgJobRoom(snapshot.organizationId, snapshot.id);
    await client.join(jobRoom);

    client.emit('job.snapshot', {
      generationJobId: snapshot.id,
      organizationId: snapshot.organizationId,
      status: snapshot.status,
      progressPct: snapshot.progressPct,
      currentStage: snapshot.currentStage,
      providerSlug: snapshot.providerSlug,
      fallbackUsed: snapshot.fallbackUsed,
      outputSummaryJson: snapshot.outputSummaryJson,
      errorCode: snapshot.errorCode,
      errorMessage: snapshot.errorMessage,
    });

    return { ok: true, room: jobRoom, jobId: snapshot.id };
  }

  @SubscribeMessage('canvas:patch')
  async handleCanvasPatch(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() body: { organizationId?: string; imageId?: string; layers?: unknown[] },
  ) {
    const user = client.data.user;
    const organizationId = body?.organizationId?.trim();
    const imageId = body?.imageId?.trim();
    if (!user || !organizationId || !imageId || !Array.isArray(body.layers)) {
      return { ok: false, error: 'Invalid canvas patch payload' };
    }

    if (await this.isSessionRevoked(user.sessionId)) {
      client.disconnect(true);
      return { ok: false, error: 'Session revoked' };
    }

    const member = await this.verifyMembership(organizationId, user.id);
    if (!member || member.role === 'viewer') {
      return { ok: false, error: 'Editor permissions required' };
    }

    const sanitizedLayers = sanitizeSvgCanvasLayers(body.layers);
    client.to(buildOrgRoom(organizationId)).emit('canvas:patched', {
      organizationId,
      imageId,
      updatedByUserId: user.id,
      layers: sanitizedLayers,
      timestamp: new Date().toISOString(),
    });

    return { ok: true, layerCount: sanitizedLayers.length };
  }

  private async isSessionRevoked(sessionId: string): Promise<boolean> {
    if (!sessionId || this.redisService.client.status !== 'ready') {
      return false;
    }
    const revoked = await this.redisService.client
      .get(`revoked_sid:${sessionId}`)
      .catch(() => null);
    return Boolean(revoked);
  }

  private async verifyMembership(
    organizationId: string,
    userId: string,
  ): Promise<OrganizationMemberEntity | null> {
    try {
      return await this.memberRepo.findOne({ where: { organizationId, userId } });
    } catch {
      return null;
    }
  }

  private extractToken(client: Socket): string | null {
    const authToken = client.handshake.auth?.token;
    if (typeof authToken === 'string' && authToken.trim()) {
      return authToken.replace(/^Bearer\s+/i, '').trim();
    }
    const header = client.handshake.headers?.authorization;
    if (typeof header === 'string' && header.toLowerCase().startsWith('bearer ')) {
      return header.slice(7).trim();
    }
    return null;
  }
}
