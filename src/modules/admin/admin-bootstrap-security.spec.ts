import 'reflect-metadata';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import assert from 'node:assert/strict';
import test from 'node:test';
import { RATE_LIMIT_KEY, RateLimitGuard, type RateLimitOptions } from '../../common/guards/rate-limit.guard';
import {
  OrganizationEntity,
  OrganizationMemberEntity,
  ProjectEntity,
  UserEntity,
  UserOAuthIdentityEntity,
  UserSessionEntity,
} from '../../database/entities/identity.entities';
import {
  AdminSettingEntity,
  FeatureFlagEntity,
  ProviderEntity,
  ProviderSettingEntity,
} from '../../database/entities/platform-admin.entities';
import { AuthService } from '../auth/auth.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminController } from './admin.controller';
import { ADMIN_BOOTSTRAP_CLAIMED_KEY, AdminService } from './admin.service';

class InMemoryRepo<T extends Record<string, any>> {
  private seq = 1;
  constructor(public readonly rows: T[] = []) {}

  create(partial: Partial<T>): T {
    return {
      id: partial.id ?? `id-${this.seq++}`,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...partial,
    } as unknown as T;
  }

  async save(entity: T | T[]): Promise<T | T[]> {
    const items = Array.isArray(entity) ? entity : [entity];
    for (const item of items) {
      if (!item.id) {
        (item as any).id = `id-${this.seq++}`;
      }
      const idx = this.rows.findIndex((r) => r.id === item.id);
      if (idx >= 0) {
        this.rows[idx] = item;
      } else {
        this.rows.push(item);
      }
    }
    return entity;
  }

  private matchesWhere(row: T, where: Record<string, any>): boolean {
    return Object.entries(where).every(([k, v]) => {
      if (v && typeof v === 'object' && '@instanceof' in v) {
        // TypeORM FindOperator (In / IsNull)
        if (v.type === 'in' && Array.isArray(v.value)) {
          return v.value.includes(row[k]);
        }
        if (v.type === 'isNull') {
          return row[k] === null || row[k] === undefined;
        }
      }
      return row[k] === v;
    });
  }

  async findOne(opts: { where: Record<string, any> }): Promise<T | null> {
    return this.rows.find((row) => this.matchesWhere(row, opts.where)) ?? null;
  }

  async find(opts?: { where?: Record<string, any> }): Promise<T[]> {
    if (!opts?.where) return [...this.rows];
    return this.rows.filter((row) => this.matchesWhere(row, opts.where!));
  }

  async count(opts?: { where?: Record<string, any> }): Promise<number> {
    const matched = await this.find(opts);
    return matched.length;
  }
}

function buildAdminHarness(bootstrapSecret = 'bootstrap-secret-super-strong-12345') {
  const users = new InMemoryRepo<UserEntity>();
  const oauths = new InMemoryRepo<UserOAuthIdentityEntity>();
  const sessions = new InMemoryRepo<UserSessionEntity>();
  const orgs = new InMemoryRepo<OrganizationEntity>();
  const members = new InMemoryRepo<OrganizationMemberEntity>();
  const projects = new InMemoryRepo<ProjectEntity>();
  const providers = new InMemoryRepo<ProviderEntity>();
  const providerSettings = new InMemoryRepo<ProviderSettingEntity>();
  const flags = new InMemoryRepo<FeatureFlagEntity>();
  const adminSettings = new InMemoryRepo<AdminSettingEntity>();

  const repoMap = new Map<any, InMemoryRepo<any>>([
    [UserEntity, users],
    [UserOAuthIdentityEntity, oauths],
    [UserSessionEntity, sessions],
    [OrganizationEntity, orgs],
    [OrganizationMemberEntity, members],
    [ProjectEntity, projects],
    [ProviderEntity, providers],
    [ProviderSettingEntity, providerSettings],
    [FeatureFlagEntity, flags],
    [AdminSettingEntity, adminSettings],
  ]);

  const dataSource = {
    transaction: async <T>(cb: (manager: any) => Promise<T>): Promise<T> => {
      const manager = {
        getRepository: (entity: any) => {
          const repo = repoMap.get(entity);
          if (!repo) throw new Error(`Missing mock repo for ${entity?.name}`);
          return repo;
        },
      };
      return cb(manager);
    },
  };

  const kvStore = new Map<string, string>();
  const counters = new Map<string, number>();
  const redisService = {
    client: {
      status: 'ready',
      get: async (key: string) => kvStore.get(key) ?? null,
      set: async (key: string, val: string) => {
        kvStore.set(key, val);
        return 'OK';
      },
      del: async (key: string) => {
        kvStore.delete(key);
        return 1;
      },
      incr: async (key: string) => {
        const next = (counters.get(key) ?? 0) + 1;
        counters.set(key, next);
        return next;
      },
      expire: async () => 1,
      ttl: async () => 900,
    },
    getJson: async () => null,
    setJson: async () => undefined,
    del: async (key: string) => {
      kvStore.delete(key);
      return 1;
    },
  };

  const accessSecret = 'test-access-secret-minimum-32-characters';
  const jwtService = new JwtService({ secret: accessSecret });

  const configService = {
    getOrThrow: (key: string) => {
      assert.equal(key, 'auth');
      return {
        accessSecret,
        refreshSecret: 'test-refresh-secret-minimum-32-characters',
        accessTtl: '15m',
        refreshTtlDefault: '7d',
        refreshTtlRemember: '30d',
        tokenEncryptionKey: '0123456789abcdef0123456789abcdef',
        adminBootstrapSecret: bootstrapSecret,
        sso: {},
      };
    },
  };

  const logger = {
    setContext: () => undefined,
    info: () => undefined,
    warn: () => undefined,
    error: () => undefined,
  };

  const memberRepoProxy = Object.assign(Object.create(members), {
    find: async (opts: { where: Record<string, any> }) => {
      const matched = await members.find(opts);
      return matched.map((m) => ({
        ...m,
        organization: orgs.rows.find((o) => o.id === m.organizationId),
      }));
    },
  });

  const authService = new AuthService(
    dataSource as any,
    users as any,
    oauths as any,
    sessions as any,
    memberRepoProxy as any,
    jwtService,
    redisService as any,
    { verify: async () => { throw new Error('unused'); } } as any,
    logger as any,
    configService as any,
  );

  const adminService = new AdminService(
    dataSource as any,
    providers as any,
    providerSettings as any,
    flags as any,
    adminSettings as any,
    users as any,
    redisService as any,
    authService,
    configService as any,
  );

  const jwtGuard = new JwtAuthGuard(
    new Reflector(),
    jwtService,
    redisService as any,
    configService as any,
  );

  return {
    adminService,
    authService,
    jwtService,
    jwtGuard,
    redisService,
    users,
    sessions,
    adminSettings,
    kvStore,
  };
}

test('Issue #6: bootstrap fails closed without ADMIN_BOOTSTRAP_SECRET and rejects wrong secret', async () => {
  const noSecretHarness = buildAdminHarness('');
  noSecretHarness.users.rows.push(
    noSecretHarness.users.create({
      id: 'user-1',
      email: 'u1@example.com',
      fullName: 'User One',
      systemRole: 'user',
      isActive: true,
    }),
  );

  await assert.rejects(
    () =>
      noSecretHarness.adminService.bootstrapFirstAdmin('user-1', {
        bootstrapSecret: 'anything',
      }),
    ServiceUnavailableException,
  );
  assert.equal(noSecretHarness.users.rows[0].systemRole, 'user');

  const harness = buildAdminHarness('correct-secret-value-1234');
  harness.users.rows.push(
    harness.users.create({
      id: 'user-1',
      email: 'u1@example.com',
      fullName: 'User One',
      systemRole: 'user',
      isActive: true,
    }),
  );

  await assert.rejects(
    () =>
      harness.adminService.bootstrapFirstAdmin('user-1', {
        bootstrapSecret: 'wrong-secret-value',
      }),
    ForbiddenException,
  );
  assert.equal(harness.users.rows[0].systemRole, 'user');
});

test('Issue #6: bootstrap is strictly one-time only, revokes prior sessions, and blocks repeat self-promotion backdoor', async () => {
  const h = buildAdminHarness('one-time-bootstrap-secret-999');

  const founder = h.users.create({
    id: 'user-founder',
    email: 'founder@example.com',
    fullName: 'Founder',
    systemRole: 'user',
    isActive: true,
  });
  const attacker = h.users.create({
    id: 'user-attacker',
    email: 'attacker@example.com',
    fullName: 'Attacker',
    systemRole: 'user',
    isActive: true,
  });
  h.users.rows.push(founder, attacker);

  // Create active pre-bootstrap session for founder
  h.sessions.rows.push(
    h.sessions.create({
      id: 'sid-founder-pre',
      userId: founder.id,
      refreshTokenHash: 'hash-1',
      rememberMe: false,
      expiresAt: new Date(Date.now() + 3600_000),
      revokedAt: null,
    }),
  );

  const prePromotionJwt = await h.jwtService.signAsync({
    sub: founder.id,
    email: founder.email,
    fullName: founder.fullName,
    systemRole: 'user',
    sid: 'sid-founder-pre',
    type: 'access',
  });

  // 1. First bootstrap succeeds
  const res = await h.adminService.bootstrapFirstAdmin(
    founder.id,
    { bootstrapSecret: 'one-time-bootstrap-secret-999' },
    'sid-founder-pre',
  );
  assert.equal(res.promoted, true);
  assert.equal(res.reauthRequired, true);
  assert.equal(h.users.rows[0].systemRole, 'super_admin');
  assert.ok(h.sessions.rows[0].revokedAt instanceof Date);
  assert.equal(h.kvStore.get('revoked_sid:sid-founder-pre'), '1');

  // Pre-promotion JWT is immediately rejected by JwtAuthGuard
  await assert.rejects(
    () =>
      h.jwtGuard.canActivate({
        getHandler: () => (() => undefined),
        getClass: () => AdminController,
        switchToHttp: () => ({
          getRequest: () => ({
            headers: { authorization: `Bearer ${prePromotionJwt}` },
          }),
        }),
      } as any),
    UnauthorizedException,
  );

  // 2. Second bootstrap call by another user with the SAME valid secret MUST fail (no self-promotion backdoor)
  await assert.rejects(
    () =>
      h.adminService.bootstrapFirstAdmin(
        attacker.id,
        { bootstrapSecret: 'one-time-bootstrap-secret-999' },
        'sid-attacker',
      ),
    ConflictException,
  );
  assert.equal(attacker.systemRole, 'user');

  // 3. Cannot tamper with the bootstrap claim marker via upsertAdminSetting
  await assert.rejects(
    () =>
      h.adminService.upsertAdminSetting(ADMIN_BOOTSTRAP_CLAIMED_KEY, founder.id, {
        valueJson: null,
      }),
    ForbiddenException,
  );
});

test('Issue #6: updateUserRole revokes all target sessions on role change/deactivation and blocks self-role modification', async () => {
  const h = buildAdminHarness();

  const superAdmin = h.users.create({
    id: 'sa-1',
    email: 'sa@example.com',
    fullName: 'Super Admin',
    systemRole: 'super_admin',
    isActive: true,
  });
  const targetAdmin = h.users.create({
    id: 'adm-1',
    email: 'adm@example.com',
    fullName: 'Target Admin',
    systemRole: 'admin',
    isActive: true,
  });
  h.users.rows.push(superAdmin, targetAdmin);

  h.sessions.rows.push(
    h.sessions.create({
      id: 'sid-adm-1',
      userId: targetAdmin.id,
      refreshTokenHash: 'hash-adm-1',
      rememberMe: false,
      expiresAt: new Date(Date.now() + 3600_000),
      revokedAt: null,
    }),
    h.sessions.create({
      id: 'sid-adm-2',
      userId: targetAdmin.id,
      refreshTokenHash: 'hash-adm-2',
      rememberMe: false,
      expiresAt: new Date(Date.now() + 3600_000),
      revokedAt: null,
    }),
  );

  // Self-demotion / self-role change is blocked
  await assert.rejects(
    () =>
      h.adminService.updateUserRole(superAdmin.id, superAdmin.id, {
        systemRole: 'user',
      }),
    BadRequestException,
  );

  // Demoting targetAdmin revokes ALL their sessions in DB + Redis
  const updated = await h.adminService.updateUserRole(targetAdmin.id, superAdmin.id, {
    systemRole: 'user',
  });
  assert.equal(updated.systemRole, 'user');
  assert.ok(h.sessions.rows[0].revokedAt instanceof Date);
  assert.ok(h.sessions.rows[1].revokedAt instanceof Date);
  assert.equal(h.kvStore.get('revoked_sid:sid-adm-1'), '1');
  assert.equal(h.kvStore.get('revoked_sid:sid-adm-2'), '1');

  const staleAdminJwt = await h.jwtService.signAsync({
    sub: targetAdmin.id,
    email: targetAdmin.email,
    fullName: targetAdmin.fullName,
    systemRole: 'admin',
    sid: 'sid-adm-1',
    type: 'access',
  });

  await assert.rejects(
    () =>
      h.jwtGuard.canActivate({
        getHandler: () => (() => undefined),
        getClass: () => AdminController,
        switchToHttp: () => ({
          getRequest: () => ({
            headers: { authorization: `Bearer ${staleAdminJwt}` },
          }),
        }),
      } as any),
    UnauthorizedException,
  );
});

test('Issue #6: AdminController.bootstrapFirstAdmin enforces global RateLimitGuard (5 req / 15m across accounts & IPs)', async () => {
  const reflector = new Reflector();
  const metadata = reflector.get<RateLimitOptions | undefined>(
    RATE_LIMIT_KEY,
    AdminController.prototype.bootstrapFirstAdmin,
  );
  assert.ok(metadata, 'Expected @RateLimit decorator on AdminController.bootstrapFirstAdmin');
  assert.equal(metadata.limit, 5);
  assert.equal(metadata.windowSec, 900);
  assert.equal(metadata.keyPrefix, 'admin:bootstrap');
  assert.equal(metadata.scope, 'global');

  const h = buildAdminHarness();
  const guard = new RateLimitGuard(reflector, h.redisService as any);

  for (let i = 1; i <= 5; i += 1) {
    const allowed = await guard.canActivate({
      getHandler: () => AdminController.prototype.bootstrapFirstAdmin,
      getClass: () => AdminController,
      switchToHttp: () => ({
        getRequest: () => ({
          method: 'POST',
          path: '/v1/admin/bootstrap',
          ip: `10.0.0.${i}`,
          user: { id: `attacker-${i}` },
        }),
        getResponse: () => ({ setHeader: () => undefined }),
      }),
    } as any);
    assert.equal(allowed, true);
  }

  // 6th attempt from a different attacker & IP is still globally throttled with 429
  await assert.rejects(
    () =>
      guard.canActivate({
        getHandler: () => AdminController.prototype.bootstrapFirstAdmin,
        getClass: () => AdminController,
        switchToHttp: () => ({
          getRequest: () => ({
            method: 'POST',
            path: '/v1/admin/bootstrap',
            ip: '10.0.0.99',
            user: { id: 'attacker-99' },
          }),
          getResponse: () => ({ setHeader: () => undefined }),
        }),
      } as any),
    (err: unknown) =>
      err instanceof HttpException && err.getStatus() === HttpStatus.TOO_MANY_REQUESTS,
  );
});
