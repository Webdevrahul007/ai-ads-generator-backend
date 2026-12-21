import type { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import { apiReference } from '@scalar/nestjs-api-reference';
import type { Request, Response } from 'express';
import { randomBytes } from 'node:crypto';
import type { AppConfig } from './configuration';

export const OPENAPI_DOCS_PATH = '/docs';
export const OPENAPI_JSON_PATH = '/docs/openapi.json';

export const OPENAPI_TAGS: ReadonlyArray<{ name: string; description: string }> = [
  { name: 'System & Health', description: 'Service status and dependency readiness checks' },
  { name: 'Auth & Sessions', description: 'Registration, login, SSO, token refresh, password recovery, and session management' },
  { name: 'Users & Profile', description: 'Current user profile, notification preferences, password changes, and OAuth links' },
  { name: 'Workspaces & Projects', description: 'Organization workspaces, member roles, and creative projects' },
  { name: 'Brand Kits', description: 'Brand identity kits, guidelines, visual tokens, and URL-based brand extraction' },
  { name: 'Products & Shopify', description: 'Product catalog management, URL imports, and Shopify store synchronization' },
  { name: 'Studios & Media Library', description: 'Multi-variant orchestration, Shotstack renders, S3/R2 asset uploads, and creative library' },
  { name: 'Image Studio', description: 'AI image generation, canvas layers, and favorites' },
  { name: 'Video Studio', description: 'AI video generation jobs and outputs' },
  { name: 'UGC Studio', description: 'AI UGC creator video generation and jobs' },
  { name: 'Localization & Dubbing', description: '1-click multi-language ad copy localization and lip-sync video dubbing' },
  { name: 'SEO Content', description: 'AI SEO blog and marketing content generation' },
  { name: 'Competitor Intelligence', description: 'Competitor tracking, ad library curation, and AI ad remixing' },
  { name: 'Social Publishing & Ads', description: 'Social OAuth connections and paid ad campaign publishing' },
  { name: 'Realtime Events', description: 'Workspace Server-Sent Events (SSE) job progress streams' },
  { name: 'Billing & Credits', description: 'Pricing catalog, Stripe checkout/portal, subscriptions, PAYG metering, and PDF invoices' },
  { name: 'Shares', description: 'Workspace share links and public password-protected asset viewer' },
  { name: 'Webhooks', description: 'Signed inbound webhooks for Stripe, AI providers, and Shopify' },
  { name: 'Admin', description: 'Platform admin bootstrap, provider circuit controls, DLQ replay, feature flags, and system settings' },
];

export function shouldEnableApiDocs(
  appConfig: Pick<AppConfig, 'nodeEnv' | 'apiDocsEnabled'>,
): boolean {
  if (typeof appConfig.apiDocsEnabled === 'boolean') {
    return appConfig.apiDocsEnabled;
  }
  return appConfig.nodeEnv !== 'production';
}

export function buildOpenApiDocument(
  app: INestApplication,
  appConfig: Pick<AppConfig, 'appUrl'>,
): OpenAPIObject {
  const builder = new DocumentBuilder()
    .setTitle('AdCrex API')
    .setDescription(
      [
        'AdCrex AI Ad Creation Studio Backend API.',
        '',
        '### Authentication',
        'Use **Bearer JWT** authentication returned by `/v1/auth/login` or `/v1/auth/refresh` for protected routes.',
        '',
        '### OpenAPI Spec JSON',
        `Download or import the OpenAPI JSON schema from [\`${OPENAPI_JSON_PATH}\`](${OPENAPI_JSON_PATH}).`,
      ].join('\n'),
    )
    .setVersion('1.0.0')
    .addServer(appConfig.appUrl, 'API Server')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Enter your JWT access token',
      },
      'bearer',
    );

  for (const tag of OPENAPI_TAGS) {
    builder.addTag(tag.name, tag.description);
  }

  const document = SwaggerModule.createDocument(app, builder.build(), {
    deepScanRoutes: true,
    operationIdFactory: (controllerKey: string, methodKey: string) =>
      `${controllerKey.replace(/Controller$/, '')}_${methodKey}`,
  });

  const declaredTags = new Set(OPENAPI_TAGS.map((t) => t.name));
  const httpMethods = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head'] as const;
  for (const pathItem of Object.values(document.paths ?? {})) {
    if (!pathItem) continue;
    for (const method of httpMethods) {
      const op = pathItem[method];
      if (op?.tags && op.tags.length > 1) {
        const filtered = op.tags.filter((tag) => declaredTags.has(tag));
        if (filtered.length > 0) {
          op.tags = filtered;
        }
      }
    }
  }

  return document;
}

export function setupApiDocumentation(
  app: NestExpressApplication,
  appConfig: Pick<AppConfig, 'nodeEnv' | 'apiDocsEnabled' | 'appUrl'>,
): boolean {
  if (!shouldEnableApiDocs(appConfig)) {
    return false;
  }

  const document = buildOpenApiDocument(app, appConfig);
  const serializedSpec = JSON.stringify(document);
  const httpInstance = app.getHttpAdapter().getInstance();

  httpInstance.get(OPENAPI_JSON_PATH, (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(serializedSpec);
  });

  httpInstance.get(OPENAPI_DOCS_PATH, (req: Request, res: Response) => {
    const nonce = randomBytes(16).toString('base64');
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        `script-src 'self' 'nonce-${nonce}' https://cdn.jsdelivr.net`,
        "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com https://cdn.jsdelivr.net data:",
        "img-src 'self' data: https:",
        "connect-src 'self' https://cdn.jsdelivr.net",
      ].join('; '),
    );
    res.setHeader('Cache-Control', 'no-store');

    const handler = apiReference({
      pageTitle: 'AdCrex API Reference',
      url: OPENAPI_JSON_PATH,
      nonce,
      theme: 'kepler',
      layout: 'modern',
      darkMode: true,
      defaultHttpClient: {
        targetKey: 'node',
        clientKey: 'fetch',
      },
      authentication: {
        preferredSecurityScheme: 'bearer',
      },
    }) as (request: Request, response: Response) => void;

    handler(req, res);
  });

  return true;
}
