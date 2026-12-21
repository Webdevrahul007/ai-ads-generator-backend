import 'reflect-metadata';
import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_DATABASE_ENTITIES } from '../entities';
import { InitialSchema1734400000000 } from '../migrations/1734400000000-InitialSchema';
import { PerformanceAndLocalizationTables1734600000000 } from '../migrations/1734600000000-PerformanceAndLocalizationTables';
import {
  ADMIN_SETTINGS_SEED,
  FEATURE_FLAGS_SEED,
  PRICING_PLANS_SEED,
  PROVIDERS_SEED,
  PROVIDER_SETTINGS_SEED,
} from './seed-data';

test('ALL_DATABASE_ENTITIES registers all 34 normalized TypeORM tables', () => {
  assert.equal(ALL_DATABASE_ENTITIES.length, 34);
});

test('PROVIDERS_SEED includes all required AI providers and valid fallback links', () => {
  const slugs = new Set(PROVIDERS_SEED.map((p) => p.slug));
  for (const required of [
    'nano_banana',
    'flux',
    'fal_ai',
    'shotstack',
    'heygen',
    'creatify',
    'gemini',
  ]) {
    assert.equal(slugs.has(required), true, `Missing provider ${required}`);
  }

  for (const provider of PROVIDERS_SEED) {
    if (provider.fallbackProviderSlug) {
      assert.equal(
        slugs.has(provider.fallbackProviderSlug),
        true,
        `Invalid fallbackProviderSlug for ${provider.slug}`,
      );
    }
  }

  for (const setting of PROVIDER_SETTINGS_SEED) {
    assert.equal(
      slugs.has(setting.providerSlug),
      true,
      `Provider setting references unknown provider ${setting.providerSlug}`,
    );
  }
});

test('PRICING_PLANS_SEED matches frontend Starter, Growth, and Agency plans', () => {
  assert.equal(PRICING_PLANS_SEED.length, 3);
  const bySlug = new Map(PRICING_PLANS_SEED.map((p) => [p.slug, p]));

  assert.deepEqual(
    {
      monthly: bySlug.get('starter')?.monthlyPriceCents,
      annual: bySlug.get('starter')?.annualPriceCents,
      credits: bySlug.get('starter')?.monthlyCredits,
    },
    { monthly: 3900, annual: 3100, credits: 150 },
  );

  assert.deepEqual(
    {
      monthly: bySlug.get('growth')?.monthlyPriceCents,
      annual: bySlug.get('growth')?.annualPriceCents,
      credits: bySlug.get('growth')?.monthlyCredits,
    },
    { monthly: 8900, annual: 7100, credits: 500 },
  );

  assert.deepEqual(
    {
      monthly: bySlug.get('agency')?.monthlyPriceCents,
      annual: bySlug.get('agency')?.annualPriceCents,
      credits: bySlug.get('agency')?.monthlyCredits,
    },
    { monthly: 24900, annual: 19900, credits: 2000 },
  );
});

test('FEATURE_FLAGS_SEED and ADMIN_SETTINGS_SEED have unique keys', () => {
  const flagKeys = FEATURE_FLAGS_SEED.map((f) => f.flagKey);
  assert.equal(new Set(flagKeys).size, flagKeys.length);

  const settingKeys = ADMIN_SETTINGS_SEED.map((s) => s.settingKey);
  assert.equal(new Set(settingKeys).size, settingKeys.length);
});

test('InitialSchema1734400000000 executes 32 CREATE TABLE statements and 32 DROP TABLE statements', async () => {
  const migration = new InitialSchema1734400000000();
  const upSql: string[] = [];
  const downSql: string[] = [];

  await migration.up({
    query: async (sql: string) => {
      upSql.push(sql);
    },
  } as never);

  await migration.down({
    query: async (sql: string) => {
      downSql.push(sql);
    },
  } as never);

  assert.equal(upSql.length, 32);
  assert.equal(downSql.length, 32);
  assert.equal(
    upSql.every((sql) => sql.includes('CREATE TABLE')),
    true,
  );
  assert.equal(
    downSql.every((sql) => sql.includes('DROP TABLE IF EXISTS')),
    true,
  );
});

test('PerformanceAndLocalizationTables1734600000000 creates and drops ad_campaign_metrics and localization_jobs tables', async () => {
  const migration = new PerformanceAndLocalizationTables1734600000000();
  const upSql: string[] = [];
  const downSql: string[] = [];

  await migration.up({
    query: async (sql: string) => {
      upSql.push(sql);
    },
  } as never);

  await migration.down({
    query: async (sql: string) => {
      downSql.push(sql);
    },
  } as never);

  assert.equal(upSql.length, 2);
  assert.equal(downSql.length, 2);
  assert.equal(
    upSql.some((sql) => sql.includes('ad_campaign_metrics')),
    true,
  );
  assert.equal(
    upSql.some((sql) => sql.includes('localization_jobs')),
    true,
  );
  assert.equal(
    downSql.every((sql) => sql.includes('DROP TABLE IF EXISTS')),
    true,
  );
});
