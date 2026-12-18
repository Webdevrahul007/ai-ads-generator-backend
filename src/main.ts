import { ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import 'reflect-metadata';
import { AppModule } from './app.module';
import { REQUEST_ID_HEADER } from './common/middleware/request-id.middleware';
import type { AppConfig } from './config/configuration';
import { OPENAPI_DOCS_PATH, setupApiDocumentation } from './config/openapi.setup';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
    rawBody: true,
  });

  app.useBodyParser('json', { limit: '1mb' });
  app.useBodyParser('urlencoded', { limit: '1mb', extended: true });

  const logger = app.get(Logger);
  app.useLogger(logger);

  const configService = app.get(ConfigService);
  const appConfig = configService.getOrThrow<AppConfig>('app');

  const httpInstance = app.getHttpAdapter().getInstance();
  if (typeof httpInstance?.set === 'function') {
    httpInstance.set('trust proxy', 1);
  }

  app.use(helmet());
  app.enableCors({
    origin: appConfig.frontendUrl,
    credentials: true,
    exposedHeaders: [REQUEST_ID_HEADER],
  });

  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  const docsEnabled = setupApiDocumentation(app, appConfig);
  if (docsEnabled) {
    logger.log(`OpenAPI Scalar docs mounted at ${appConfig.appUrl}${OPENAPI_DOCS_PATH}`);
  }

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.enableShutdownHooks();

  const server = await app.listen(appConfig.port, '0.0.0.0');
  if (server && typeof server.headersTimeout === 'number') {
    server.headersTimeout = 15_000;
    server.keepAliveTimeout = 65_000;
  }
  logger.log(`AdCrex API listening on ${appConfig.appUrl} (0.0.0.0:${appConfig.port})`);
}

bootstrap().catch((err: unknown) => {
  console.error('Failed to bootstrap AdCrex API:', err);
  process.exit(1);
});
