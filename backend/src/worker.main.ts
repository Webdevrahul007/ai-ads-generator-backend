import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import 'reflect-metadata';
import { AppModule } from './app.module';
import type { AppConfig } from './config/configuration';

async function bootstrapWorker(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, {
    bufferLogs: true,
  });

  const logger = app.get(Logger);
  app.useLogger(logger);
  app.enableShutdownHooks();

  const configService = app.get(ConfigService);
  const appConfig = configService.getOrThrow<AppConfig>('app');
  logger.log(`AdCrex background worker context initialized (${appConfig.nodeEnv})`);
}

bootstrapWorker().catch((err: unknown) => {
  console.error('Failed to bootstrap AdCrex worker:', err);
  process.exit(1);
});
