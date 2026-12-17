import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  PaymentHistoryEntity,
  PricingPlanEntity,
  SubscriptionEntity,
  UsageLogEntity,
} from '../../database/entities/billing.entities';
import { OrganizationEntity } from '../../database/entities/identity.entities';
import {
  AdminSettingEntity,
  FeatureFlagEntity,
} from '../../database/entities/platform-admin.entities';
import { BillingController, PublicBillingCatalogController } from './billing.controller';
import { BillingService } from './billing.service';
import { StripeClientService } from './stripe-client.service';

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([
      OrganizationEntity,
      PricingPlanEntity,
      SubscriptionEntity,
      PaymentHistoryEntity,
      UsageLogEntity,
      AdminSettingEntity,
      FeatureFlagEntity,
    ]),
  ],
  controllers: [PublicBillingCatalogController, BillingController],
  providers: [StripeClientService, BillingService],
  exports: [StripeClientService, BillingService],
})
export class BillingModule {}
