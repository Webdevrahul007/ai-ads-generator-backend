import 'reflect-metadata';
import { NotFoundException } from '@nestjs/common';
import { EventEmitter } from 'node:events';
import assert from 'node:assert/strict';
import test from 'node:test';
import { firstValueFrom, take } from 'rxjs';
import { RealtimeBusService } from './realtime-bus.service';
import { RealtimeController } from './realtime.controller';
import {
  buildOrgJobRoom,
  buildOrgRoom,
  RealtimeGateway,
} from './realtime.gateway';

class SimpleRepo<T extends Record<string, any>> {
  constructor(private readonly rows: T[] = []) {}
  async findOne(opts: { where: Record<string, any> }): Promise<T | null> {
    return (
      this.rows.find((row) =>
        Object.entries(opts.where).every(([k, v]) => row[k] === v),
      ) ?? null
    );
  }
}

function createFakeSocket(user: {
  id: string;
  email: string;
  fullName: string;
  systemRole: 'user' | 'admin' | 'super_admin';
  sessionId: string;
}) {
  const joinedRooms = new Set<string>();
  const emitted: Array<{ event: string; payload: any }> = [];
  let disconnected = false;

  return {
    id: `sock-${user.id}`,
    data: { user },
    handshake: { auth: {}, headers: {} },
    rooms: joinedRooms,
    joinedRooms,
    emitted,
    get disconnected() {
      return disconnected;
    },
    join: async (room: string) => {
      joinedRooms.add(room);
    },
    emit: (event: string, payload: unknown) => {
      emitted.push({ event, payload });
    },
    to: (room: string) => ({
      emit: (event: string, payload: unknown) => {
        emitted.push({ event: `room:${room}:${event}`, payload });
      },
    }),
    disconnect: () => {
      disconnected = true;
    },
  };
}

function buildRealtimeHarness(revokedSids = new Set<string>()) {
  const subEmitter = new EventEmitter();
  const mockRedisService = {
    client: {
      status: 'ready',
      get: async (key: string) => {
        if (key.startsWith('revoked_sid:')) {
          const sid = key.slice('revoked_sid:'.length);
          return revokedSids.has(sid) ? '1' : null;
        }
        return null;
      },
    },
    pubClient: { status: 'end' },
    subClient: Object.assign(subEmitter, {
      status: 'end',
      psubscribe: async () => undefined,
      punsubscribe: async () => undefined,
    }),
  };

  const logger = {
    setContext: () => undefined,
    info: () => undefined,
    warn: () => undefined,
    error: () => undefined,
    debug: () => undefined,
  };

  const configService = {
    getOrThrow: (k: string) => {
      if (k === 'redis') {
        return { host: '127.0.0.1', port: 6379, keyPrefix: 'adcrex:' };
      }
      if (k === 'auth') {
        return { accessSecret: 'test-access-secret-32-chars-minimum' };
      }
      return {};
    },
  };

  const bus = new RealtimeBusService(
    mockRedisService as any,
    logger as any,
    configService as any,
  );

  const memberRepo = new SimpleRepo([
    { organizationId: 'org-a', userId: 'user-a', role: 'owner' },
    { organizationId: 'org-b', userId: 'user-b', role: 'owner' },
  ]);

  const jobRepo = new SimpleRepo([
    {
      id: 'job-b-secret',
      organizationId: 'org-b',
      status: 'processing',
      progressPct: 50,
      currentStage: 'generating_images',
      providerSlug: 'flux',
      fallbackUsed: false,
      outputSummaryJson: { prompt: 'secret Org B brief' },
      errorCode: null,
      errorMessage: null,
    },
  ]);

  const gateway = new RealtimeGateway(
    { verifyAsync: async () => ({}) } as any,
    mockRedisService as any,
    bus,
    memberRepo as any,
    jobRepo as any,
    logger as any,
    configService as any,
  );

  const roomEmissions = new Map<string, Array<{ event: string; payload: any }>>();
  gateway.server = {
    to: (room: string) => ({
      emit: (event: string, payload: unknown) => {
        const list = roomEmissions.get(room) ?? [];
        list.push({ event, payload });
        roomEmissions.set(room, list);
      },
    }),
  } as any;
  gateway.onModuleInit();

  const controller = new RealtimeController(bus, jobRepo as any);

  return { bus, gateway, controller, roomEmissions, subEmitter, revokedSids };
}

test('Issue #4: blocks Org A member from joining Org B job room and scopes rooms by organization', async () => {
  const h = buildRealtimeHarness();
  try {
    const attackerSocket = createFakeSocket({
      id: 'user-a',
      email: 'a@example.com',
      fullName: 'User A',
      systemRole: 'user',
      sessionId: 'sid-a',
    });

    // Attempt 1: Org A member supplies organizationId=org-a with Org B's jobId
    const res1 = await h.gateway.handleJoinJob(attackerSocket as any, {
      organizationId: 'org-a',
      jobId: 'job-b-secret',
    });
    assert.equal(res1.ok, false);
    assert.equal(attackerSocket.joinedRooms.size, 0);

    // Attempt 2: Org A member supplies organizationId=org-b with Org B's jobId
    const res2 = await h.gateway.handleJoinJob(attackerSocket as any, {
      organizationId: 'org-b',
      jobId: 'job-b-secret',
    });
    assert.equal(res2.ok, false);
    assert.equal(attackerSocket.joinedRooms.size, 0);

    // Legitimate Org B member joins Org B job room -> gets org-scoped room only
    const victimSocket = createFakeSocket({
      id: 'user-b',
      email: 'b@example.com',
      fullName: 'User B',
      systemRole: 'user',
      sessionId: 'sid-b',
    });
    const resB = await h.gateway.handleJoinJob(victimSocket as any, {
      organizationId: 'org-b',
      jobId: 'job-b-secret',
    });
    assert.equal(resB.ok, true);
    assert.equal(resB.room, buildOrgJobRoom('org-b', 'job-b-secret'));
    assert.ok(victimSocket.joinedRooms.has('org:org-b:job:job-b-secret'));
    assert.ok(!victimSocket.joinedRooms.has('job:job-b-secret'));
    assert.equal(victimSocket.emitted[0]?.event, 'job.snapshot');

    // Broadcast event -> routed ONLY to org:org-b and org:org-b:job:job-b-secret (never unscoped job:*)
    await h.bus.publish({
      event: 'job.progress',
      organizationId: 'org-b',
      generationJobId: 'job-b-secret',
      status: 'completed',
      progressPct: 100,
    });

    assert.equal(h.roomEmissions.has('job:job-b-secret'), false);
    assert.equal(h.roomEmissions.get(buildOrgRoom('org-b'))?.length, 1);
    assert.equal(h.roomEmissions.get(buildOrgJobRoom('org-b', 'job-b-secret'))?.length, 1);
    assert.equal(h.roomEmissions.get(buildOrgRoom('org-a')) ?? undefined, undefined);
  } finally {
    h.gateway.onModuleDestroy();
    await h.bus.onModuleDestroy();
  }
});

test('Issue #4: SSE streamWorkspaceEvents rejects cross-tenant jobId query parameter', async () => {
  const h = buildRealtimeHarness();
  try {
    await assert.rejects(
      () => h.controller.streamWorkspaceEvents('org-a', 'job-b-secret'),
      NotFoundException,
    );

    const stream$ = await h.controller.streamWorkspaceEvents('org-b', 'job-b-secret');
    const nextEvtPromise = firstValueFrom(stream$.pipe(take(1)));
    await h.bus.publish({
      event: 'job.progress',
      organizationId: 'org-a',
      generationJobId: 'job-a-other',
      status: 'processing',
    });
    await h.bus.publish({
      event: 'job.progress',
      organizationId: 'org-b',
      generationJobId: 'job-b-secret',
      status: 'completed',
    });

    const msg = await nextEvtPromise;
    assert.equal((msg.data as any).organizationId, 'org-b');
    assert.equal((msg.data as any).generationJobId, 'job-b-secret');
  } finally {
    h.gateway.onModuleDestroy();
    await h.bus.onModuleDestroy();
  }
});

test('Issue #4: revoked WebSocket session cannot join rooms or send canvas patches, and Redis pmessage checks channel org match', async () => {
  const revoked = new Set<string>(['sid-revoked']);
  const h = buildRealtimeHarness(revoked);
  try {
    await h.bus.onModuleInit();

    const sock = createFakeSocket({
      id: 'user-a',
      email: 'a@example.com',
      fullName: 'User A',
      systemRole: 'user',
      sessionId: 'sid-revoked',
    });

    const joinWs = await h.gateway.handleJoinWorkspace(sock as any, { organizationId: 'org-a' });
    assert.equal(joinWs.ok, false);
    assert.equal(sock.disconnected, true);

    const joinJob = await h.gateway.handleJoinJob(sock as any, {
      organizationId: 'org-b',
      jobId: 'job-b-secret',
    });
    assert.equal(joinJob.ok, false);
    assert.equal(sock.joinedRooms.size, 0);

    // Spoofed Redis pmessage where payload organizationId disagrees with Redis channel must be dropped
    const observed: string[] = [];
    const sub = h.bus.observeAll().subscribe((e) => observed.push(e.organizationId));
    h.subEmitter.emit(
      'pmessage',
      'adcrex:job:progress:*',
      'adcrex:job:progress:org-a',
      JSON.stringify({ event: 'job.progress', organizationId: 'org-b', timestamp: new Date().toISOString() }),
    );
    h.subEmitter.emit(
      'pmessage',
      'adcrex:job:progress:*',
      'adcrex:job:progress:org-a',
      JSON.stringify({ event: 'job.progress', organizationId: 'org-a', timestamp: new Date().toISOString() }),
    );
    sub.unsubscribe();

    assert.deepEqual(observed, ['org-a']);
  } finally {
    h.gateway.onModuleDestroy();
    await h.bus.onModuleDestroy();
  }
});
