import 'reflect-metadata';
import {
  ConflictException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import assert from 'node:assert/strict';
import { createSign, generateKeyPairSync } from 'node:crypto';
import test from 'node:test';
import {
  OrganizationEntity,
  OrganizationMemberEntity,
  ProjectEntity,
  UserEntity,
  UserOAuthIdentityEntity,
  UserSessionEntity,
} from '../../database/entities/identity.entities';
import { AuthService } from './auth.service';
import { SsoVerifierService, type VerifiedSsoProfile } from './sso-verifier.service';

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

  async findOne(opts: { where: Record<string, any> }): Promise<T | null> {
    return (
      this.rows.find((row) =>
        Object.entries(opts.where).every(([k, v]) => row[k] === v),
      ) ?? null
    );
  }

  async find(opts: { where: Record<string, any> }): Promise<T[]> {
    return this.rows.filter((row) =>
      Object.entries(opts.where).every(([k, v]) => row[k] === v),
    );
  }
}

function makeVerifier(overrides?: {
  googleClientId?: string;
  googleClientSecret?: string;
  githubClientId?: string;
  githubClientSecret?: string;
  appleClientId?: string;
}) {
  const configService = {
    getOrThrow: (key: string) => {
      assert.equal(key, 'auth');
      return {
        accessSecret: 'test-access-secret-minimum-32-characters',
        refreshSecret: 'test-refresh-secret-minimum-32-characters',
        accessTtl: '15m',
        refreshTtlDefault: '7d',
        refreshTtlRemember: '30d',
        tokenEncryptionKey: '0123456789abcdef0123456789abcdef',
        sso: {
          googleClientId: 'google-client-id-123',
          googleClientSecret: 'google-client-secret-xyz',
          githubClientId: 'github-client-id-123',
          githubClientSecret: 'github-client-secret-xyz',
          appleClientId: 'com.adcrex.web',
          ...overrides,
        },
      };
    },
  };
  return new SsoVerifierService(configService as any);
}

function b64urlJson(obj: unknown): string {
  return Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
}

function signAppleJwt(
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
  privateKeyPem: string,
): string {
  const signingInput = `${b64urlJson(header)}.${b64urlJson(payload)}`;
  const signer = createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = signer.sign(privateKeyPem).toString('base64url');
  return `${signingInput}.${signature}`;
}

test('Issue #5: Google SSO fails closed when client ID is missing and rejects mismatched aud/iss/exp/unverified email', async () => {
  const originalFetch = globalThis.fetch;
  try {
    // 1. Missing client ID fails closed even when idToken is supplied directly
    const unconfiguredVerifier = makeVerifier({ googleClientId: '' });
    await assert.rejects(
      () => unconfiguredVerifier.verify({ provider: 'google', idToken: 'some.fake.token' }),
      ServiceUnavailableException,
    );

    const verifier = makeVerifier();
    const futureExp = Math.floor(Date.now() / 1000) + 600;

    // 2. Audience mismatch rejected
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          sub: 'g-sub-1',
          aud: 'other-client-id',
          iss: 'https://accounts.google.com',
          exp: futureExp,
          email: 'User@Example.com',
          email_verified: true,
        }),
        { status: 200 },
      );
    await assert.rejects(
      () => verifier.verify({ provider: 'google', idToken: 'token-bad-aud' }),
      UnauthorizedException,
    );

    // 3. Issuer mismatch rejected
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          sub: 'g-sub-1',
          aud: 'google-client-id-123',
          iss: 'https://evil.example.com',
          exp: futureExp,
          email: 'user@example.com',
          email_verified: true,
        }),
        { status: 200 },
      );
    await assert.rejects(
      () => verifier.verify({ provider: 'google', idToken: 'token-bad-iss' }),
      UnauthorizedException,
    );

    // 4. Expired token rejected
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          sub: 'g-sub-1',
          aud: 'google-client-id-123',
          iss: 'https://accounts.google.com',
          exp: Math.floor(Date.now() / 1000) - 10,
          email: 'user@example.com',
          email_verified: true,
        }),
        { status: 200 },
      );
    await assert.rejects(
      () => verifier.verify({ provider: 'google', idToken: 'token-expired' }),
      UnauthorizedException,
    );

    // 5. Unverified email rejected
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          sub: 'g-sub-1',
          aud: 'google-client-id-123',
          iss: 'https://accounts.google.com',
          exp: futureExp,
          email: 'user@example.com',
          email_verified: false,
        }),
        { status: 200 },
      );
    await assert.rejects(
      () => verifier.verify({ provider: 'google', idToken: 'token-unverified' }),
      UnauthorizedException,
    );

    // 6. Valid tokeninfo accepted and normalized
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          sub: 'g-sub-1',
          aud: 'google-client-id-123',
          iss: 'https://accounts.google.com',
          exp: String(futureExp),
          email: '  Alice@Example.com ',
          email_verified: 'true',
          name: 'Alice',
        }),
        { status: 200 },
      );
    const profile = await verifier.verify({ provider: 'google', idToken: 'valid-token' });
    assert.equal(profile.provider, 'google');
    assert.equal(profile.providerUserId, 'g-sub-1');
    assert.equal(profile.email, 'alice@example.com');
    assert.equal(profile.emailVerified, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Issue #5: Apple SSO fails closed without client ID, safely handles malformed JWT segments, verifies RS256 signature & audience', async () => {
  const originalFetch = globalThis.fetch;
  try {
    const unconfiguredVerifier = makeVerifier({ appleClientId: '' });
    await assert.rejects(
      () => unconfiguredVerifier.verify({ provider: 'apple', idToken: 'a.b.c' }),
      ServiceUnavailableException,
    );

    const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const publicJwk = publicKey.export({ format: 'jwk' });
    const applePrivatePem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();

    const verifier = makeVerifier();

    // 1. Malformed non-JSON / JSON-array JWT segments must throw UnauthorizedException (never SyntaxError)
    const badJsonToken = `${Buffer.from('not-json', 'utf8').toString('base64url')}.${b64urlJson({})}.sig`;
    await assert.rejects(
      () => verifier.verify({ provider: 'apple', idToken: badJsonToken }),
      UnauthorizedException,
    );

    const jsonArrayHeaderToken = `${b64urlJson(['not-an-object'])}.${b64urlJson({})}.sig`;
    await assert.rejects(
      () => verifier.verify({ provider: 'apple', idToken: jsonArrayHeaderToken }),
      UnauthorizedException,
    );

    // 2. Rejects alg: none
    const noneAlgToken = `${b64urlJson({ alg: 'none', kid: 'apple-k1' })}.${b64urlJson({ sub: '1' })}.sig`;
    await assert.rejects(
      () => verifier.verify({ provider: 'apple', idToken: noneAlgToken }),
      UnauthorizedException,
    );

    // Serve Apple JWKS
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          keys: [{ ...publicJwk, kid: 'apple-k1', kty: 'RSA', alg: 'RS256', use: 'sig' }],
        }),
        { status: 200 },
      );

    const nowSec = Math.floor(Date.now() / 1000);

    // 3. Rejects audience mismatch even with valid signature
    const wrongAudToken = signAppleJwt(
      { alg: 'RS256', kid: 'apple-k1' },
      {
        iss: 'https://appleid.apple.com',
        aud: 'com.attacker.app',
        exp: nowSec + 600,
        iat: nowSec,
        sub: 'apple-sub-1',
        email: 'user@example.com',
        email_verified: true,
      },
      applePrivatePem,
    );
    await assert.rejects(
      () => verifier.verify({ provider: 'apple', idToken: wrongAudToken }),
      UnauthorizedException,
    );

    // 4. Rejects tampered signature
    const validToken = signAppleJwt(
      { alg: 'RS256', kid: 'apple-k1' },
      {
        iss: 'https://appleid.apple.com',
        aud: 'com.adcrex.web',
        exp: nowSec + 600,
        iat: nowSec,
        sub: 'apple-sub-1',
        email: 'AppleUser@Example.com',
        email_verified: 'true',
      },
      applePrivatePem,
    );
    const parts = validToken.split('.');
    const tamperedSig = `${parts[0]}.${parts[1]}.${Buffer.from('wrong-sig').toString('base64url')}`;
    await assert.rejects(
      () => verifier.verify({ provider: 'apple', idToken: tamperedSig }),
      UnauthorizedException,
    );

    // 5. Accepts valid RS256 Apple ID token
    const verified = await verifier.verify({ provider: 'apple', idToken: validToken });
    assert.equal(verified.provider, 'apple');
    assert.equal(verified.providerUserId, 'apple-sub-1');
    assert.equal(verified.email, 'appleuser@example.com');
    assert.equal(verified.emailVerified, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Issue #5: GitHub SSO rejects fallback to unverified profile.email when /user/emails has no verified address', async () => {
  const originalFetch = globalThis.fetch;
  try {
    const verifier = makeVerifier();
    globalThis.fetch = async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === 'https://github.com/login/oauth/access_token') {
        return new Response(JSON.stringify({ access_token: 'gh-access-123' }), { status: 200 });
      }
      if (url === 'https://api.github.com/user') {
        return new Response(
          JSON.stringify({ id: 999, login: 'octocat', email: 'unverified@example.com' }),
          { status: 200 },
        );
      }
      if (url === 'https://api.github.com/user/emails') {
        return new Response(
          JSON.stringify([{ email: 'unverified@example.com', primary: true, verified: false }]),
          { status: 200 },
        );
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    };

    await assert.rejects(
      () => verifier.verify({ provider: 'github', code: 'gh-code-1' }),
      UnauthorizedException,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

function buildAuthServiceHarness(nextProfile: () => VerifiedSsoProfile) {
  const users = new InMemoryRepo<UserEntity>();
  const oauths = new InMemoryRepo<UserOAuthIdentityEntity>();
  const sessions = new InMemoryRepo<UserSessionEntity>();
  const orgs = new InMemoryRepo<OrganizationEntity>();
  const members = new InMemoryRepo<OrganizationMemberEntity>();
  const projects = new InMemoryRepo<ProjectEntity>();

  const repoMap = new Map<any, InMemoryRepo<any>>([
    [UserEntity, users],
    [UserOAuthIdentityEntity, oauths],
    [UserSessionEntity, sessions],
    [OrganizationEntity, orgs],
    [OrganizationMemberEntity, members],
    [ProjectEntity, projects],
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

  // memberRepo.find in listUserWorkspaces uses relations: { organization: true }
  const memberRepoProxy = Object.assign(Object.create(members), {
    find: async (opts: { where: Record<string, any> }) => {
      const matched = await members.find(opts);
      return matched.map((m) => ({
        ...m,
        organization: orgs.rows.find((o) => o.id === m.organizationId),
      }));
    },
  });

  const jwtService = {
    signAsync: async (payload: Record<string, any>) => `jwt.${payload.sub}.${payload.sid}`,
  };
  const redisService = {
    client: { status: 'end', set: async () => 'OK' },
    getJson: async () => null,
    setJson: async () => undefined,
    del: async () => 0,
  };
  const ssoVerifier = {
    verify: async () => nextProfile(),
  };
  const logger = {
    setContext: () => undefined,
    info: () => undefined,
    warn: () => undefined,
    error: () => undefined,
  };
  const configService = {
    getOrThrow: () => ({
      accessSecret: 'test-access-secret-minimum-32-characters',
      refreshSecret: 'test-refresh-secret-minimum-32-characters',
      accessTtl: '15m',
      refreshTtlDefault: '7d',
      refreshTtlRemember: '30d',
      tokenEncryptionKey: '0123456789abcdef0123456789abcdef',
      sso: {},
    }),
  };

  const authService = new AuthService(
    dataSource as any,
    users as any,
    oauths as any,
    sessions as any,
    memberRepoProxy as any,
    jwtService as any,
    redisService as any,
    ssoVerifier as any,
    logger as any,
    configService as any,
  );

  return { authService, users, oauths, sessions, orgs, members };
}

test('Issue #5: Account linking safety blocks pre-account hijacking, admin auto-linking, conflicting subjects, and orphaned identities', async () => {
  let currentProfile: VerifiedSsoProfile = {
    provider: 'google',
    providerUserId: 'sub-google-1',
    email: 'victim@example.com',
    emailVerified: true,
    fullName: 'Victim',
    avatarUrl: null,
  };
  const h = buildAuthServiceHarness(() => currentProfile);

  // 1. Pre-account hijacking: existing unverified user cannot be auto-linked via SSO
  h.users.rows.push(
    h.users.create({
      id: 'user-unverified',
      email: 'victim@example.com',
      fullName: 'Attacker Pre-Registered',
      systemRole: 'user',
      emailVerifiedAt: null,
      isActive: true,
    }),
  );

  await assert.rejects(
    () => h.authService.authenticateSso({ provider: 'google', idToken: 'tok' }, {}),
    ConflictException,
  );
  assert.equal(h.oauths.rows.length, 0);
  assert.equal(h.users.rows[0].emailVerifiedAt, null);

  // 2. Privileged admin user cannot be auto-linked via SSO
  h.users.rows.push(
    h.users.create({
      id: 'user-admin',
      email: 'admin@example.com',
      fullName: 'Admin User',
      systemRole: 'admin',
      emailVerifiedAt: new Date(),
      isActive: true,
    }),
  );
  currentProfile = {
    provider: 'google',
    providerUserId: 'sub-admin-attempt',
    email: 'admin@example.com',
    emailVerified: true,
    fullName: 'Admin',
    avatarUrl: null,
  };
  await assert.rejects(
    () => h.authService.authenticateSso({ provider: 'google', idToken: 'tok' }, {}),
    ConflictException,
  );
  assert.equal(h.oauths.rows.length, 0);

  // 3. Verified standard user links cleanly, then another providerUserId for same provider is rejected
  h.users.rows.push(
    h.users.create({
      id: 'user-verified',
      email: 'verified@example.com',
      fullName: 'Verified User',
      systemRole: 'user',
      emailVerifiedAt: new Date(),
      isActive: true,
    }),
  );
  currentProfile = {
    provider: 'google',
    providerUserId: 'sub-verified-1',
    email: 'verified@example.com',
    emailVerified: true,
    fullName: 'Verified User',
    avatarUrl: null,
  };
  const firstAuth = await h.authService.authenticateSso(
    { provider: 'google', idToken: 'tok' },
    {},
  );
  assert.equal(firstAuth.user.id, 'user-verified');
  assert.equal(h.oauths.rows.length, 1);

  currentProfile = {
    provider: 'google',
    providerUserId: 'sub-verified-different',
    email: 'verified@example.com',
    emailVerified: true,
    fullName: 'Verified User',
    avatarUrl: null,
  };
  await assert.rejects(
    () => h.authService.authenticateSso({ provider: 'google', idToken: 'tok' }, {}),
    ConflictException,
  );

  // 4. Existing OAuth identity pointing to missing user must fail closed (never fall through to create duplicate account)
  h.oauths.rows.push(
    h.oauths.create({
      id: 'oauth-orphan',
      userId: 'user-deleted-999',
      provider: 'apple',
      providerUserId: 'apple-orphan-sub',
      email: 'orphan@example.com',
    }),
  );
  currentProfile = {
    provider: 'apple',
    providerUserId: 'apple-orphan-sub',
    email: 'orphan@example.com',
    emailVerified: true,
    fullName: 'Orphan',
    avatarUrl: null,
  };
  const userCountBefore = h.users.rows.length;
  await assert.rejects(
    () => h.authService.authenticateSso({ provider: 'apple', idToken: 'tok' }, {}),
    UnauthorizedException,
  );
  assert.equal(h.users.rows.length, userCountBefore);

  // 5. Brand-new SSO user provisions verified account, workspace, owner role, identity, and tokens
  currentProfile = {
    provider: 'apple',
    providerUserId: 'apple-new-sub',
    email: 'brandnew@example.com',
    emailVerified: true,
    fullName: 'Brand New',
    avatarUrl: null,
  };
  const newAuth = await h.authService.authenticateSso(
    { provider: 'apple', idToken: 'tok' },
    {},
  );
  assert.equal(newAuth.user.email, 'brandnew@example.com');
  assert.ok(newAuth.user.emailVerifiedAt instanceof Date);
  assert.equal(newAuth.workspaces.length, 1);
  assert.equal(newAuth.workspaces[0].role, 'owner');
});
