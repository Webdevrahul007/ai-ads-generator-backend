import type { MigrationInterface, QueryRunner } from 'typeorm';

export class PerformanceAndLocalizationTables1734600000000 implements MigrationInterface {
  name = 'PerformanceAndLocalizationTables1734600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE \`ad_campaign_metrics\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`deleted_at\` datetime(3) NULL,
        \`organization_id\` char(36) NOT NULL,
        \`campaign_id\` char(36) NOT NULL,
        \`platform\` enum('meta','tiktok','youtube','instagram','linkedin','pinterest') NOT NULL DEFAULT 'meta',
        \`date_start\` date NOT NULL,
        \`date_end\` date NOT NULL,
        \`impressions\` int NOT NULL DEFAULT 0,
        \`clicks\` int NOT NULL DEFAULT 0,
        \`video_views_3s\` int NOT NULL DEFAULT 0,
        \`video_thru_plays\` int NOT NULL DEFAULT 0,
        \`conversions\` int NOT NULL DEFAULT 0,
        \`spend_cents\` int NOT NULL DEFAULT 0,
        \`revenue_cents\` int NOT NULL DEFAULT 0,
        \`frequency\` decimal(6,2) NOT NULL DEFAULT 0.00,
        \`ctr_pct\` decimal(8,4) NOT NULL DEFAULT 0.0000,
        \`hook_rate_pct\` decimal(8,4) NOT NULL DEFAULT 0.0000,
        \`hold_rate_pct\` decimal(8,4) NOT NULL DEFAULT 0.0000,
        \`roas\` decimal(8,4) NOT NULL DEFAULT 0.0000,
        \`cpa_cents\` int NOT NULL DEFAULT 0,
        \`performance_tag\` enum('winner','promising','fatigue','underperforming','learning') NOT NULL DEFAULT 'learning',
        \`source\` enum('manual','meta_api','tiktok_api') NOT NULL DEFAULT 'manual',
        \`raw_payload_json\` json NULL,
        PRIMARY KEY (\`id\`),
        KEY \`idx_ad_campaign_metrics_org_id\` (\`organization_id\`),
        KEY \`idx_ad_campaign_metrics_campaign_id\` (\`campaign_id\`),
        CONSTRAINT \`fk_ad_campaign_metrics_org\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_ad_campaign_metrics_campaign\` FOREIGN KEY (\`campaign_id\`) REFERENCES \`ad_campaigns\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`localization_jobs\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`deleted_at\` datetime(3) NULL,
        \`organization_id\` char(36) NOT NULL,
        \`user_id\` char(36) NOT NULL,
        \`project_id\` char(36) NULL,
        \`brand_kit_id\` char(36) NULL,
        \`source_library_item_id\` char(36) NULL,
        \`source_ugc_job_id\` char(36) NULL,
        \`generation_job_id\` char(36) NULL,
        \`batch_id\` char(36) NOT NULL,
        \`source_language\` varchar(32) NOT NULL DEFAULT 'en-US',
        \`target_language\` varchar(64) NOT NULL,
        \`target_locale\` varchar(32) NOT NULL,
        \`target_currency\` varchar(8) NULL,
        \`source_script\` text NOT NULL,
        \`localized_script\` text NOT NULL,
        \`localized_hook\` varchar(280) NULL,
        \`localized_cta\` varchar(80) NULL,
        \`localized_price_display\` varchar(64) NULL,
        \`source_video_url\` varchar(1024) NULL,
        \`dubbed_video_url\` varchar(1024) NULL,
        \`dubbing_provider_slug\` enum('heygen','script_only') NOT NULL DEFAULT 'script_only',
        \`lip_sync_enabled\` tinyint(1) NOT NULL DEFAULT 0,
        \`external_provider_job_id\` varchar(160) NULL,
        \`status\` enum('queued','processing','completed','failed') NOT NULL DEFAULT 'completed',
        \`error_message\` text NULL,
        \`metadata_json\` json NULL,
        PRIMARY KEY (\`id\`),
        KEY \`idx_localization_jobs_org_id\` (\`organization_id\`),
        KEY \`idx_localization_jobs_batch_id\` (\`batch_id\`),
        CONSTRAINT \`fk_localization_jobs_org\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_localization_jobs_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE RESTRICT,
        CONSTRAINT \`fk_localization_jobs_project\` FOREIGN KEY (\`project_id\`) REFERENCES \`projects\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_localization_jobs_brand_kit\` FOREIGN KEY (\`brand_kit_id\`) REFERENCES \`brand_kits\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_localization_jobs_library_item\` FOREIGN KEY (\`source_library_item_id\`) REFERENCES \`library_items\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_localization_jobs_ugc_job\` FOREIGN KEY (\`source_ugc_job_id\`) REFERENCES \`ugc_jobs\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_localization_jobs_generation_job\` FOREIGN KEY (\`generation_job_id\`) REFERENCES \`generation_jobs\` (\`id\`) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS `localization_jobs`;');
    await queryRunner.query('DROP TABLE IF EXISTS `ad_campaign_metrics`;');
  }
}
