import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  PaymentHistoryEntity,
  PricingPlanEntity,
  SubscriptionEntity,
} from '../../database/entities/billing.entities';
import { OrganizationEntity } from '../../database/entities/identity.entities';
import {
  GeneratedVideoEntity,
  GenerationVariantEntity,
  RenderEntity,
  UgcJobEntity,
} from '../../database/entities/media-generation.entities';
import {
  ProviderEntity,
  ProviderSettingEntity,
  WebhookEventEntity,
} from '../../database/entities/platform-admin.entities';
import { AdminWebhooksController, WebhooksController } from './webhooks.controller';
import { WebhooksService } from './webhooks.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      WebhookEventEntity,
      OrganizationEntity,
      PricingPlanEntity,
      SubscriptionEntity,
      PaymentHistoryEntity,
      ProviderEntity,
      ProviderSettingEntity,
      GeneratedVideoEntity,
      RenderEntity,
      UgcJobEntity,
      GenerationVariantEntity,
    ]),
  ],
  controllers: [WebhooksController, AdminWebhooksController],
  providers: [WebhooksService],
  exports: [WebhooksService],
})
export class WebhooksModule {}
