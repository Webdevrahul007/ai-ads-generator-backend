import 'reflect-metadata';
import { Module, VersioningType } from '@nestjs/common';
import { NestFactory, Reflector } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { getRepositoryToken } from '@nestjs/typeorm';
import assert from 'node:assert/strict';
import test from 'node:test';
import { DataSource } from 'typeorm';
import { RateLimitGuard } from '../common/guards/rate-limit.guard';
import { OrganizationMemberEntity } from '../database/entities/identity.entities';
import { AuthController } from '../modules/auth/auth.controller';
import { AuthService } from '../modules/auth/auth.service';
import { OrgAccessGuard } from '../modules/auth/guards/org-access.guard';
import { SystemRolesGuard } from '../modules/auth/guards/system-roles.guard';
import {
  BillingController,
  PublicBillingCatalogController,
} from '../modules/billing/billing.controller';
import { BillingService } from '../modules/billing/billing.service';
import { HealthController, RootStatusController } from '../modules/health/health.controller';
import { RedisService } from '../modules/redis/redis.service';
import { StorageService } from '../modules/storage/storage.service';
import { WorkspacesController } from '../modules/workspaces/workspaces.controller';
import { WorkspacesService } from '../modules/workspaces/workspaces.service';
import {
  buildOpenApiDocument,
  OPENAPI_DOCS_PATH,
  OPENAPI_JSON_PATH,
  OPENAPI_TAGS,
  setupApiDocumentation,
  shouldEnableApiDocs,
} from './openapi.setup';

const defineParams = (target: any, params: any[]) => {
  if (!Reflect.getMetadata('design:paramtypes', target)) {
    Reflect.defineMetadata('design:paramtypes', params, target);
  }
};

defineParams(HealthController, [DataSource, RedisService, StorageService]);
defineParams(AuthController, [AuthService]);
defineParams(WorkspacesController, [WorkspacesService]);
defineParams(PublicBillingCatalogController, [BillingService]);
defineParams(BillingController, [BillingService]);
defineParams(RateLimitGuard, [Reflector, RedisService]);
defineParams(OrgAccessGuard, [Reflector, getRepositoryToken(OrganizationMemberEntity)]);
defineParams(SystemRolesGuard, [Reflector]);

@Module({
  controllers: [
    RootStatusController,
    HealthController,
    AuthController,
    WorkspacesController,
    PublicBillingCatalogController,
    BillingController,
  ],
  providers: [
    Reflector,
    RateLimitGuard,
    OrgAccessGuard,
    SystemRolesGuard,
    { provide: DataSource, useValue: {} },
    { provide: RedisService, useValue: { client: { status: 'wait' } } },
    { provide: StorageService, useValue: {} },
    { provide: AuthService, useValue: {} },
    { provide: WorkspacesService, useValue: {} },
    { provide: BillingService, useValue: {} },
    { provide: getRepositoryToken(OrganizationMemberEntity), useValue: {} },
  ],
})
class OpenApiTestStubModule {}

test('shouldEnableApiDocs defaults on outside production and respects explicit override', () => {
  assert.equal(shouldEnableApiDocs({ nodeEnv: 'development', apiDocsEnabled: true }), true);
  assert.equal(shouldEnableApiDocs({ nodeEnv: 'test', apiDocsEnabled: true }), true);
  assert.equal(shouldEnableApiDocs({ nodeEnv: 'production', apiDocsEnabled: false }), false);
  assert.equal(shouldEnableApiDocs({ nodeEnv: 'production', apiDocsEnabled: true }), true);
});

test('setupApiDocumentation mounts organized OpenAPI JSON and Scalar UI with CSP nonce', async () => {
  const app = await NestFactory.create<NestExpressApplication>(OpenApiTestStubModule, {
    logger: false,
    abortOnError: false,
  });

  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  try {
    const disabled = setupApiDocumentation(app, {
      nodeEnv: 'production',
      apiDocsEnabled: false,
      appUrl: 'https://api.adcrex.example',
    });
    assert.equal(disabled, false);

    const document = buildOpenApiDocument(app, { appUrl: 'http://localhost:3000' });
    assert.equal(document.info.title, 'AdCrex API');
    assert.ok((document.components?.securitySchemes as Record<string, any>)?.bearer);
    assert.deepEqual(
      document.tags?.map((t) => t.name),
      OPENAPI_TAGS.map((t) => t.name),
    );

    const brandKitsGet = document.paths['/v1/workspaces/{orgId}/brand-kits']?.get;
    assert.ok(brandKitsGet, 'Expected GET /v1/workspaces/{orgId}/brand-kits in OpenAPI paths');
    assert.deepEqual(brandKitsGet.tags, ['Brand Kits']);
    assert.ok(
      brandKitsGet.security?.some((s) => Object.prototype.hasOwnProperty.call(s, 'bearer')),
      'Expected bearer security on protected brand-kits route',
    );

    const brandKitsExtractPost = document.paths['/v1/workspaces/{orgId}/brand-kits/extract']?.post;
    assert.ok(brandKitsExtractPost);
    assert.deepEqual(brandKitsExtractPost.tags, ['Brand Kits']);

    const authLoginPost = document.paths['/v1/auth/login']?.post;
    assert.ok(authLoginPost);
    assert.deepEqual(authLoginPost.tags, ['Auth & Sessions']);
    assert.equal(authLoginPost.security, undefined);

    const enabled = setupApiDocumentation(app, {
      nodeEnv: 'development',
      apiDocsEnabled: true,
      appUrl: 'http://localhost:3000',
    });
    assert.equal(enabled, true);

    await app.init();
    const server = await app.listen(0, '127.0.0.1');
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    assert.ok(port > 0);

    const jsonRes = await fetch(`http://127.0.0.1:${port}${OPENAPI_JSON_PATH}`);
    assert.equal(jsonRes.status, 200);
    assert.match(jsonRes.headers.get('content-type') ?? '', /application\/json/);
    const specBody = (await jsonRes.json()) as {
      info?: { title?: string };
      paths?: Record<string, unknown>;
    };
    assert.equal(specBody.info?.title, 'AdCrex API');
    assert.ok(specBody.paths?.['/v1/workspaces/{orgId}/brand-kits']);

    const htmlRes = await fetch(`http://127.0.0.1:${port}${OPENAPI_DOCS_PATH}`);
    assert.equal(htmlRes.status, 200);
    assert.match(htmlRes.headers.get('content-type') ?? '', /text\/html/);
    const csp = htmlRes.headers.get('content-security-policy') ?? '';
    assert.match(csp, /https:\/\/cdn\.jsdelivr\.net/);
    assert.match(csp, /nonce-/);

    const htmlBody = await htmlRes.text();
    assert.match(htmlBody, /AdCrex API Reference/);
    assert.match(htmlBody, /\/docs\/openapi\.json/);
    assert.match(htmlBody, /Scalar\.createApiReference/);
  } finally {
    await app.close();
  }
});
