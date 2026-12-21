import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';
import { RateLimitGuard } from './common/guards/rate-limit.guard';
import { AppLoggerModule } from './common/logger/app-logger.module';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware';
import { AppConfigModule } from './config/app-config.module';
import { DatabaseModule } from './database/database.module';
import { AiIntelligenceModule } from './common/ai/ai-intelligence.module';
import { AdminModule } from './modules/admin/admin.module';
import { AuthModule } from './modules/auth/auth.module';
import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard';
import { BillingModule } from './modules/billing/billing.module';
import { CompetitorModule } from './modules/competitor/competitor.module';
import { HealthModule } from './modules/health/health.module';
import { ImageGenerationModule } from './modules/image-generation/image-generation.module';
import { LocalizationModule } from './modules/localization/localization.module';
import { MediaGenerationModule } from './modules/media-generation/media-generation.module';
import { ProvidersModule } from './modules/providers/providers.module';
import { QueuesModule } from './modules/queues/queues.module';
import { RealtimeModule } from './modules/realtime/realtime.module';
import { RedisModule } from './modules/redis/redis.module';
import { SeoContentModule } from './modules/seo-content/seo-content.module';
import { SocialPublishingModule } from './modules/social-publishing/social-publishing.module';
import { StorageModule } from './modules/storage/storage.module';
import { UgcGenerationModule } from './modules/ugc-generation/ugc-generation.module';
import { UsersModule } from './modules/users/users.module';
import { VideoGenerationModule } from './modules/video-generation/video-generation.module';
import { WebhooksModule } from './modules/webhooks/webhooks.module';
import { WorkspacesModule } from './modules/workspaces/workspaces.module';

@Module({
  imports: [
    AppConfigModule,
    AppLoggerModule,
    AiIntelligenceModule,
    DatabaseModule,
    RedisModule,
    StorageModule,
    RealtimeModule,
    ProvidersModule,
    QueuesModule,
    MediaGenerationModule,
    ImageGenerationModule,
    VideoGenerationModule,
    UgcGenerationModule,
    LocalizationModule,
    SeoContentModule,
    CompetitorModule,
    SocialPublishingModule,
    BillingModule,
    WebhooksModule,
    AuthModule,
    UsersModule,
    WorkspacesModule,
    AdminModule,
    HealthModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RateLimitGuard,
    },
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
