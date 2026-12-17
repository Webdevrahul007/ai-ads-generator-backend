import 'reflect-metadata';
import AppDataSource from '../data-source';
import { PricingPlanEntity } from '../entities/billing.entities';
import {
  AdminSettingEntity,
  FeatureFlagEntity,
  ProviderEntity,
  ProviderSettingEntity,
} from '../entities/platform-admin.entities';
import {
  ADMIN_SETTINGS_SEED,
  FEATURE_FLAGS_SEED,
  PRICING_PLANS_SEED,
  PROVIDERS_SEED,
  PROVIDER_SETTINGS_SEED,
} from './seed-data';

export async function runSeed(): Promise<void> {
  if (!AppDataSource.isInitialized) {
    await AppDataSource.initialize();
  }

  try {
    await AppDataSource.transaction(async (manager) => {
      const providerRepo = manager.getRepository(ProviderEntity);
      const providerSettingRepo = manager.getRepository(ProviderSettingEntity);
      const flagRepo = manager.getRepository(FeatureFlagEntity);
      const planRepo = manager.getRepository(PricingPlanEntity);
      const adminSettingRepo = manager.getRepository(AdminSettingEntity);

      const providerIdBySlug = new Map<string, string>();

      for (const item of PROVIDERS_SEED) {
        let existing = await providerRepo.findOne({ where: { slug: item.slug } });
        if (!existing) {
          existing = providerRepo.create(item);
        } else {
          existing.displayName = item.displayName;
          existing.capability = item.capability;
          existing.priority = item.priority;
          existing.baseUrl = item.baseUrl;
          existing.rateLimitRpm = item.rateLimitRpm;
          existing.timeoutMs = item.timeoutMs;
          existing.supportsFallback = item.supportsFallback;
          existing.fallbackProviderSlug = item.fallbackProviderSlug;
          existing.description = item.description;
        }
        const saved = await providerRepo.save(existing);
        providerIdBySlug.set(saved.slug, saved.id);
      }

      for (const setting of PROVIDER_SETTINGS_SEED) {
        const providerId = providerIdBySlug.get(setting.providerSlug);
        if (!providerId) continue;

        let existing = await providerSettingRepo.findOne({
          where: {
            providerId,
            settingKey: setting.settingKey,
            environment: setting.environment,
          },
        });
        if (!existing) {
          existing = providerSettingRepo.create({
            providerId,
            settingKey: setting.settingKey,
            settingValueJson: setting.settingValueJson,
            isSecret: setting.isSecret,
            environment: setting.environment,
          });
          await providerSettingRepo.save(existing);
        }
      }

      for (const flag of FEATURE_FLAGS_SEED) {
        let existing = await flagRepo.findOne({ where: { flagKey: flag.flagKey } });
        if (!existing) {
          existing = flagRepo.create(flag);
          await flagRepo.save(existing);
        } else {
          existing.name = flag.name;
          existing.description = flag.description;
          await flagRepo.save(existing);
        }
      }

      for (const plan of PRICING_PLANS_SEED) {
        let existing = await planRepo.findOne({ where: { slug: plan.slug } });
        if (!existing) {
          existing = planRepo.create(plan);
        } else {
          existing.name = plan.name;
          existing.subtitle = plan.subtitle;
          existing.monthlyPriceCents = plan.monthlyPriceCents;
          existing.annualPriceCents = plan.annualPriceCents;
          existing.monthlyCredits = plan.monthlyCredits;
          existing.creditsBadge = plan.creditsBadge;
          existing.featuresJson = plan.featuresJson;
          existing.isHighlighted = plan.isHighlighted;
          existing.isActive = plan.isActive;
          existing.sortOrder = plan.sortOrder;
        }
        await planRepo.save(existing);
      }

      for (const setting of ADMIN_SETTINGS_SEED) {
        let existing = await adminSettingRepo.findOne({
          where: { settingKey: setting.settingKey },
        });
        if (!existing) {
          existing = adminSettingRepo.create(setting);
          await adminSettingRepo.save(existing);
        }
      }
    });

    console.info(
      `Seed completed: ${PROVIDERS_SEED.length} providers, ${PROVIDER_SETTINGS_SEED.length} provider settings, ${FEATURE_FLAGS_SEED.length} feature flags, ${PRICING_PLANS_SEED.length} pricing plans, ${ADMIN_SETTINGS_SEED.length} admin settings.`,
    );
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  }
}

if (require.main === module) {
  runSeed().catch((err: unknown) => {
    console.error('Database seed failed:', err);
    process.exit(1);
  });
}
