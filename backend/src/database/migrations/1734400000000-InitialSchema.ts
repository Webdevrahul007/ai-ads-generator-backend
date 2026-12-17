import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1734400000000 implements MigrationInterface {
  name = 'InitialSchema1734400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE \`users\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`deleted_at\` datetime(3) NULL,
        \`email\` varchar(255) NOT NULL,
        \`password_hash\` varchar(255) NULL,
        \`full_name\` varchar(160) NOT NULL,
        \`avatar_url\` varchar(1024) NULL,
        \`company\` varchar(160) NULL,
        \`job_role\` varchar(120) NULL,
        \`default_language\` varchar(20) NOT NULL DEFAULT 'en-US',
        \`timezone\` varchar(80) NOT NULL DEFAULT 'UTC',
        \`system_role\` enum('user','admin','super_admin') NOT NULL DEFAULT 'user',
        \`email_verified_at\` datetime(3) NULL,
        \`notification_prefs_json\` json NULL,
        \`last_login_at\` datetime(3) NULL,
        \`is_active\` tinyint(1) NOT NULL DEFAULT 1,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`ux_users_email\` (\`email\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`user_oauth_identities\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`user_id\` char(36) NOT NULL,
        \`provider\` enum('google','github','apple') NOT NULL,
        \`provider_user_id\` varchar(255) NOT NULL,
        \`email\` varchar(255) NULL,
        \`access_token_enc\` text NULL,
        \`refresh_token_enc\` text NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`ux_oauth_provider_subject\` (\`provider\`, \`provider_user_id\`),
        KEY \`idx_oauth_user_id\` (\`user_id\`),
        CONSTRAINT \`fk_oauth_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`user_sessions\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`user_id\` char(36) NOT NULL,
        \`refresh_token_hash\` varchar(128) NOT NULL,
        \`user_agent\` varchar(512) NULL,
        \`ip_address\` varchar(64) NULL,
        \`remember_me\` tinyint(1) NOT NULL DEFAULT 0,
        \`expires_at\` datetime(3) NOT NULL,
        \`revoked_at\` datetime(3) NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`ux_sessions_refresh_hash\` (\`refresh_token_hash\`),
        KEY \`idx_sessions_user_id\` (\`user_id\`),
        KEY \`idx_sessions_expires_at\` (\`expires_at\`),
        CONSTRAINT \`fk_sessions_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`organizations\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`deleted_at\` datetime(3) NULL,
        \`name\` varchar(160) NOT NULL,
        \`slug\` varchar(160) NOT NULL,
        \`owner_id\` char(36) NOT NULL,
        \`credit_balance\` int NOT NULL DEFAULT 0,
        \`payg_enabled\` tinyint(1) NOT NULL DEFAULT 0,
        \`payg_spending_cap_cents\` int NOT NULL DEFAULT 50000,
        \`stripe_customer_id\` varchar(120) NULL,
        \`default_brand_kit_id\` char(36) NULL,
        \`shopify_domain\` varchar(255) NULL,
        \`shopify_access_token_enc\` text NULL,
        \`settings_json\` json NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`ux_organizations_slug\` (\`slug\`),
        UNIQUE KEY \`ux_organizations_stripe_customer\` (\`stripe_customer_id\`),
        KEY \`idx_organizations_owner_id\` (\`owner_id\`),
        CONSTRAINT \`fk_organizations_owner\` FOREIGN KEY (\`owner_id\`) REFERENCES \`users\` (\`id\`) ON DELETE RESTRICT
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`organization_members\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`organization_id\` char(36) NOT NULL,
        \`user_id\` char(36) NOT NULL,
        \`role\` enum('owner','admin','editor','viewer') NOT NULL DEFAULT 'editor',
        \`invited_by\` char(36) NULL,
        \`joined_at\` datetime(3) NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`ux_org_member_org_user\` (\`organization_id\`, \`user_id\`),
        KEY \`idx_org_members_org_id\` (\`organization_id\`),
        KEY \`idx_org_members_user_id\` (\`user_id\`),
        CONSTRAINT \`fk_org_members_org\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_org_members_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`projects\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`deleted_at\` datetime(3) NULL,
        \`organization_id\` char(36) NOT NULL,
        \`name\` varchar(160) NOT NULL,
        \`slug\` varchar(160) NOT NULL,
        \`description\` text NULL,
        \`default_brand_kit_id\` char(36) NULL,
        \`status\` enum('active','archived') NOT NULL DEFAULT 'active',
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`ux_projects_org_slug\` (\`organization_id\`, \`slug\`),
        KEY \`idx_projects_org_id\` (\`organization_id\`),
        CONSTRAINT \`fk_projects_org\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`brand_kits\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`deleted_at\` datetime(3) NULL,
        \`organization_id\` char(36) NOT NULL,
        \`project_id\` char(36) NULL,
        \`name\` varchar(160) NOT NULL,
        \`domain\` varchar(255) NOT NULL,
        \`industry\` varchar(160) NOT NULL DEFAULT 'E-Commerce',
        \`logo_url\` varchar(1024) NULL,
        \`primary_color\` varchar(16) NOT NULL DEFAULT '#141414',
        \`secondary_color\` varchar(16) NOT NULL DEFAULT '#EB6308',
        \`badge_tint\` varchar(16) NOT NULL DEFAULT '#FFE27A',
        \`canvas_color\` varchar(16) NOT NULL DEFAULT '#FAF8F4',
        \`font\` varchar(120) NOT NULL DEFAULT 'Bricolage Grotesque',
        \`tagline\` varchar(255) NOT NULL DEFAULT '',
        \`voice_tone\` varchar(120) NOT NULL DEFAULT 'Direct & Plain-Spoken',
        \`guidelines\` text NULL,
        \`preview_headline\` varchar(255) NOT NULL DEFAULT '',
        \`preview_body\` text NULL,
        \`product_count\` int NOT NULL DEFAULT 0,
        \`ad_count\` int NOT NULL DEFAULT 0,
        \`extracted_source_url\` varchar(1024) NULL,
        PRIMARY KEY (\`id\`),
        KEY \`idx_brand_kits_org_id\` (\`organization_id\`),
        KEY \`idx_brand_kits_project_id\` (\`project_id\`),
        CONSTRAINT \`fk_brand_kits_org\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_brand_kits_project\` FOREIGN KEY (\`project_id\`) REFERENCES \`projects\` (\`id\`) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`products\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`deleted_at\` datetime(3) NULL,
        \`organization_id\` char(36) NOT NULL,
        \`brand_kit_id\` char(36) NULL,
        \`external_id\` varchar(160) NULL,
        \`name\` varchar(200) NOT NULL,
        \`brand\` varchar(160) NOT NULL,
        \`price_display\` varchar(32) NOT NULL DEFAULT '$0',
        \`price_cents\` int NOT NULL DEFAULT 0,
        \`currency\` varchar(8) NOT NULL DEFAULT 'USD',
        \`category\` varchar(80) NOT NULL DEFAULT 'General',
        \`source\` enum('Shopify','URL Import','Manual') NOT NULL DEFAULT 'Manual',
        \`in_stock\` tinyint(1) NOT NULL DEFAULT 1,
        \`description\` text NULL,
        \`image_url\` varchar(1024) NULL,
        \`product_url\` varchar(1024) NULL,
        \`ads_generated\` int NOT NULL DEFAULT 0,
        \`metadata_json\` json NULL,
        PRIMARY KEY (\`id\`),
        KEY \`idx_products_org_id\` (\`organization_id\`),
        KEY \`idx_products_brand_kit_id\` (\`brand_kit_id\`),
        KEY \`idx_products_external_id\` (\`external_id\`),
        CONSTRAINT \`fk_products_org\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_products_brand_kit\` FOREIGN KEY (\`brand_kit_id\`) REFERENCES \`brand_kits\` (\`id\`) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`tracked_competitors\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`deleted_at\` datetime(3) NULL,
        \`organization_id\` char(36) NOT NULL,
        \`name\` varchar(160) NOT NULL,
        \`domain\` varchar(255) NULL,
        \`active_ads\` int NOT NULL DEFAULT 0,
        \`avg_days\` int NOT NULL DEFAULT 0,
        \`primary_tag\` enum('UGC','Video','Static') NOT NULL DEFAULT 'UGC',
        \`badge_tone\` enum('yellow','blue','pink') NOT NULL DEFAULT 'yellow',
        \`thumbnail_url\` varchar(1024) NULL,
        \`last_synced_at\` datetime(3) NULL,
        PRIMARY KEY (\`id\`),
        KEY \`idx_tracked_competitors_org_id\` (\`organization_id\`),
        CONSTRAINT \`fk_tracked_competitors_org\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`competitor_ads\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`deleted_at\` datetime(3) NULL,
        \`organization_id\` char(36) NOT NULL,
        \`competitor_id\` char(36) NULL,
        \`competitor_name\` varchar(160) NOT NULL,
        \`platform\` enum('Meta','TikTok','YouTube') NOT NULL DEFAULT 'Meta',
        \`format_label\` varchar(64) NOT NULL,
        \`title\` varchar(200) NOT NULL,
        \`days_active\` int NOT NULL DEFAULT 1,
        \`hook\` text NOT NULL,
        \`thumbnail_url\` varchar(1024) NULL,
        \`aspect_ratio\` varchar(16) NOT NULL DEFAULT '9:16',
        \`external_ad_id\` varchar(160) NULL,
        \`is_saved\` tinyint(1) NOT NULL DEFAULT 0,
        PRIMARY KEY (\`id\`),
        KEY \`idx_competitor_ads_org_id\` (\`organization_id\`),
        KEY \`idx_competitor_ads_competitor_id\` (\`competitor_id\`),
        CONSTRAINT \`fk_competitor_ads_org\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_competitor_ads_competitor\` FOREIGN KEY (\`competitor_id\`) REFERENCES \`tracked_competitors\` (\`id\`) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`assets\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`deleted_at\` datetime(3) NULL,
        \`organization_id\` char(36) NOT NULL,
        \`project_id\` char(36) NULL,
        \`uploaded_by_user_id\` char(36) NULL,
        \`asset_type\` enum('image','video','audio','logo','font','document') NOT NULL,
        \`source\` enum('upload','generated','brand_extract','shopify') NOT NULL DEFAULT 'upload',
        \`storage_provider\` enum('s3','r2') NOT NULL DEFAULT 'r2',
        \`bucket\` varchar(120) NOT NULL,
        \`object_key\` varchar(512) NOT NULL,
        \`public_url\` varchar(1024) NULL,
        \`mime_type\` varchar(120) NOT NULL,
        \`byte_size\` bigint unsigned NOT NULL DEFAULT 0,
        \`sha256\` varchar(64) NULL,
        \`width\` int NULL,
        \`height\` int NULL,
        \`duration_ms\` int NULL,
        \`metadata_json\` json NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`ux_assets_object_key\` (\`object_key\`),
        KEY \`idx_assets_org_id\` (\`organization_id\`),
        KEY \`idx_assets_project_id\` (\`project_id\`),
        CONSTRAINT \`fk_assets_org\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_assets_project\` FOREIGN KEY (\`project_id\`) REFERENCES \`projects\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_assets_user\` FOREIGN KEY (\`uploaded_by_user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`generation_jobs\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`deleted_at\` datetime(3) NULL,
        \`organization_id\` char(36) NOT NULL,
        \`project_id\` char(36) NULL,
        \`user_id\` char(36) NOT NULL,
        \`brand_kit_id\` char(36) NULL,
        \`product_id\` char(36) NULL,
        \`job_type\` enum('image','video','ugc','render','seo_blog') NOT NULL,
        \`status\` enum('queued','processing','partially_completed','completed','failed','cancelled') NOT NULL DEFAULT 'queued',
        \`progress_pct\` tinyint unsigned NOT NULL DEFAULT 0,
        \`current_stage\` varchar(120) NOT NULL DEFAULT 'queued',
        \`provider_slug\` varchar(64) NOT NULL,
        \`fallback_used\` tinyint(1) NOT NULL DEFAULT 0,
        \`idempotency_key\` varchar(128) NOT NULL,
        \`prompt_or_script\` text NULL,
        \`input_payload_json\` json NULL,
        \`output_summary_json\` json NULL,
        \`credits_reserved\` int NOT NULL DEFAULT 0,
        \`credits_charged\` int NOT NULL DEFAULT 0,
        \`error_code\` varchar(64) NULL,
        \`error_message\` text NULL,
        \`started_at\` datetime(3) NULL,
        \`completed_at\` datetime(3) NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`ux_gen_jobs_org_idempotency\` (\`organization_id\`, \`idempotency_key\`),
        KEY \`idx_gen_jobs_org_status\` (\`organization_id\`, \`status\`),
        KEY \`idx_gen_jobs_user_id\` (\`user_id\`),
        KEY \`idx_gen_jobs_status\` (\`status\`),
        CONSTRAINT \`fk_gen_jobs_org\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_gen_jobs_project\` FOREIGN KEY (\`project_id\`) REFERENCES \`projects\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_gen_jobs_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE RESTRICT,
        CONSTRAINT \`fk_gen_jobs_brand_kit\` FOREIGN KEY (\`brand_kit_id\`) REFERENCES \`brand_kits\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_gen_jobs_product\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\` (\`id\`) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`generation_variants\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`generation_job_id\` char(36) NOT NULL,
        \`organization_id\` char(36) NOT NULL,
        \`variant_index\` int NOT NULL DEFAULT 0,
        \`title\` varchar(200) NOT NULL,
        \`status\` enum('queued','processing','completed','failed') NOT NULL DEFAULT 'queued',
        \`provider_slug\` varchar(64) NOT NULL,
        \`external_task_id\` varchar(160) NULL,
        \`output_asset_id\` char(36) NULL,
        \`preview_url\` varchar(1024) NULL,
        \`aspect_ratio\` varchar(16) NOT NULL DEFAULT '9:16',
        \`duration_label\` varchar(16) NULL,
        \`metadata_json\` json NULL,
        \`error_message\` text NULL,
        PRIMARY KEY (\`id\`),
        KEY \`idx_gen_variants_job_id\` (\`generation_job_id\`),
        KEY \`idx_gen_variants_org_id\` (\`organization_id\`),
        CONSTRAINT \`fk_gen_variants_job\` FOREIGN KEY (\`generation_job_id\`) REFERENCES \`generation_jobs\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_gen_variants_org\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_gen_variants_asset\` FOREIGN KEY (\`output_asset_id\`) REFERENCES \`assets\` (\`id\`) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`generated_images\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`deleted_at\` datetime(3) NULL,
        \`organization_id\` char(36) NOT NULL,
        \`project_id\` char(36) NULL,
        \`generation_job_id\` char(36) NULL,
        \`brand_kit_id\` char(36) NULL,
        \`asset_id\` char(36) NULL,
        \`mode\` enum('text_to_image','remix','product_shot') NOT NULL DEFAULT 'text_to_image',
        \`provider_slug\` varchar(64) NOT NULL,
        \`model_name\` varchar(120) NOT NULL,
        \`prompt\` text NOT NULL,
        \`aspect_ratio\` varchar(16) NOT NULL DEFAULT '1:1',
        \`width\` int NOT NULL DEFAULT 1024,
        \`height\` int NOT NULL DEFAULT 1024,
        \`image_url\` varchar(1024) NULL,
        \`svg_layers_json\` json NULL,
        \`export_format\` enum('png','jpg','webp','svg') NOT NULL DEFAULT 'png',
        \`is_favorited\` tinyint(1) NOT NULL DEFAULT 0,
        PRIMARY KEY (\`id\`),
        KEY \`idx_gen_images_org_id\` (\`organization_id\`),
        KEY \`idx_gen_images_job_id\` (\`generation_job_id\`),
        CONSTRAINT \`fk_gen_images_org\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_gen_images_project\` FOREIGN KEY (\`project_id\`) REFERENCES \`projects\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_gen_images_job\` FOREIGN KEY (\`generation_job_id\`) REFERENCES \`generation_jobs\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_gen_images_brand_kit\` FOREIGN KEY (\`brand_kit_id\`) REFERENCES \`brand_kits\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_gen_images_asset\` FOREIGN KEY (\`asset_id\`) REFERENCES \`assets\` (\`id\`) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`generated_videos\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`deleted_at\` datetime(3) NULL,
        \`organization_id\` char(36) NOT NULL,
        \`project_id\` char(36) NULL,
        \`generation_job_id\` char(36) NULL,
        \`brand_kit_id\` char(36) NULL,
        \`asset_id\` char(36) NULL,
        \`provider_slug\` varchar(64) NOT NULL DEFAULT 'fal_ai',
        \`model_name\` varchar(120) NOT NULL,
        \`prompt\` text NOT NULL,
        \`duration_sec\` int NOT NULL DEFAULT 15,
        \`resolution\` enum('360p','720p','1080p','4k') NOT NULL DEFAULT '1080p',
        \`aspect_ratio\` varchar(16) NOT NULL DEFAULT '9:16',
        \`video_url\` varchar(1024) NULL,
        \`thumbnail_url\` varchar(1024) NULL,
        \`caption_preview\` varchar(280) NULL,
        \`has_audio\` tinyint(1) NOT NULL DEFAULT 1,
        \`status\` enum('queued','processing','completed','failed') NOT NULL DEFAULT 'queued',
        PRIMARY KEY (\`id\`),
        KEY \`idx_gen_videos_org_id\` (\`organization_id\`),
        KEY \`idx_gen_videos_job_id\` (\`generation_job_id\`),
        CONSTRAINT \`fk_gen_videos_org\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_gen_videos_project\` FOREIGN KEY (\`project_id\`) REFERENCES \`projects\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_gen_videos_job\` FOREIGN KEY (\`generation_job_id\`) REFERENCES \`generation_jobs\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_gen_videos_brand_kit\` FOREIGN KEY (\`brand_kit_id\`) REFERENCES \`brand_kits\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_gen_videos_asset\` FOREIGN KEY (\`asset_id\`) REFERENCES \`assets\` (\`id\`) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`ugc_jobs\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`deleted_at\` datetime(3) NULL,
        \`organization_id\` char(36) NOT NULL,
        \`project_id\` char(36) NULL,
        \`generation_job_id\` char(36) NOT NULL,
        \`brand_kit_id\` char(36) NULL,
        \`provider_slug\` enum('heygen','creatify') NOT NULL DEFAULT 'heygen',
        \`external_job_id\` varchar(160) NULL,
        \`actor_id\` varchar(64) NOT NULL,
        \`actor_name\` varchar(120) NOT NULL,
        \`script_text\` varchar(500) NULL,
        \`audio_asset_id\` char(36) NULL,
        \`aspect_ratio\` enum('9:16','16:9','1:1','4:5') NOT NULL DEFAULT '9:16',
        \`duration_label\` varchar(16) NOT NULL DEFAULT '15s',
        \`voice_style\` varchar(80) NOT NULL DEFAULT 'Natural US',
        \`caption_style\` varchar(80) NOT NULL DEFAULT 'Bold Pop',
        \`hook_quote\` varchar(240) NULL,
        \`output_asset_id\` char(36) NULL,
        \`video_url\` varchar(1024) NULL,
        \`thumbnail_url\` varchar(1024) NULL,
        \`status\` enum('queued','processing','completed','failed') NOT NULL DEFAULT 'queued',
        \`provider_payload_json\` json NULL,
        PRIMARY KEY (\`id\`),
        KEY \`idx_ugc_jobs_org_id\` (\`organization_id\`),
        KEY \`idx_ugc_jobs_gen_job_id\` (\`generation_job_id\`),
        KEY \`idx_ugc_jobs_external_id\` (\`external_job_id\`),
        CONSTRAINT \`fk_ugc_jobs_org\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_ugc_jobs_project\` FOREIGN KEY (\`project_id\`) REFERENCES \`projects\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_ugc_jobs_gen_job\` FOREIGN KEY (\`generation_job_id\`) REFERENCES \`generation_jobs\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_ugc_jobs_brand_kit\` FOREIGN KEY (\`brand_kit_id\`) REFERENCES \`brand_kits\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_ugc_jobs_audio_asset\` FOREIGN KEY (\`audio_asset_id\`) REFERENCES \`assets\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_ugc_jobs_output_asset\` FOREIGN KEY (\`output_asset_id\`) REFERENCES \`assets\` (\`id\`) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`renders\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`deleted_at\` datetime(3) NULL,
        \`organization_id\` char(36) NOT NULL,
        \`project_id\` char(36) NULL,
        \`generation_job_id\` char(36) NULL,
        \`provider_slug\` varchar(64) NOT NULL DEFAULT 'shotstack',
        \`external_render_id\` varchar(160) NULL,
        \`template_id\` varchar(120) NULL,
        \`variant_count\` int NOT NULL DEFAULT 1,
        \`resolution\` varchar(16) NOT NULL DEFAULT '1080p',
        \`aspect_ratio\` varchar(16) NOT NULL DEFAULT '9:16',
        \`timeline_json\` json NOT NULL,
        \`output_asset_id\` char(36) NULL,
        \`output_url\` varchar(1024) NULL,
        \`thumbnail_url\` varchar(1024) NULL,
        \`render_duration_ms\` int NULL,
        \`status\` enum('queued','processing','completed','failed') NOT NULL DEFAULT 'queued',
        \`error_message\` text NULL,
        PRIMARY KEY (\`id\`),
        KEY \`idx_renders_org_id\` (\`organization_id\`),
        KEY \`idx_renders_gen_job_id\` (\`generation_job_id\`),
        KEY \`idx_renders_external_id\` (\`external_render_id\`),
        CONSTRAINT \`fk_renders_org\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_renders_project\` FOREIGN KEY (\`project_id\`) REFERENCES \`projects\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_renders_gen_job\` FOREIGN KEY (\`generation_job_id\`) REFERENCES \`generation_jobs\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_renders_output_asset\` FOREIGN KEY (\`output_asset_id\`) REFERENCES \`assets\` (\`id\`) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`library_items\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`deleted_at\` datetime(3) NULL,
        \`organization_id\` char(36) NOT NULL,
        \`project_id\` char(36) NULL,
        \`user_id\` char(36) NOT NULL,
        \`brand_kit_id\` char(36) NULL,
        \`generation_job_id\` char(36) NULL,
        \`asset_id\` char(36) NULL,
        \`item_type\` enum('ugc','video','image','render') NOT NULL,
        \`title\` varchar(200) NOT NULL,
        \`brand_name\` varchar(160) NOT NULL,
        \`channel\` varchar(120) NOT NULL DEFAULT 'TikTok & Reels',
        \`aspect_ratio\` varchar(16) NOT NULL DEFAULT '9:16',
        \`badge_label\` varchar(48) NOT NULL DEFAULT 'UGC 9:16',
        \`status\` enum('Draft','Generating','Ready','Exported','Failed') NOT NULL DEFAULT 'Ready',
        \`duration_label\` varchar(16) NULL,
        \`thumbnail_url\` varchar(1024) NULL,
        \`media_url\` varchar(1024) NULL,
        \`prompt_or_script\` text NULL,
        \`canvas_layers_json\` json NULL,
        \`is_favorite\` tinyint(1) NOT NULL DEFAULT 0,
        PRIMARY KEY (\`id\`),
        KEY \`idx_library_items_org_type\` (\`organization_id\`, \`item_type\`),
        CONSTRAINT \`fk_library_items_org\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_library_items_project\` FOREIGN KEY (\`project_id\`) REFERENCES \`projects\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_library_items_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE RESTRICT,
        CONSTRAINT \`fk_library_items_brand_kit\` FOREIGN KEY (\`brand_kit_id\`) REFERENCES \`brand_kits\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_library_items_gen_job\` FOREIGN KEY (\`generation_job_id\`) REFERENCES \`generation_jobs\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_library_items_asset\` FOREIGN KEY (\`asset_id\`) REFERENCES \`assets\` (\`id\`) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`public_shares\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`deleted_at\` datetime(3) NULL,
        \`organization_id\` char(36) NOT NULL,
        \`library_item_id\` char(36) NOT NULL,
        \`created_by_user_id\` char(36) NOT NULL,
        \`share_slug\` varchar(64) NOT NULL,
        \`title\` varchar(200) NOT NULL,
        \`is_public\` tinyint(1) NOT NULL DEFAULT 1,
        \`allow_remix\` tinyint(1) NOT NULL DEFAULT 1,
        \`view_count\` int NOT NULL DEFAULT 0,
        \`expires_at\` datetime(3) NULL,
        \`password_hash\` varchar(255) NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`ux_public_shares_slug\` (\`share_slug\`),
        KEY \`idx_public_shares_org_id\` (\`organization_id\`),
        KEY \`idx_public_shares_item_id\` (\`library_item_id\`),
        CONSTRAINT \`fk_public_shares_org\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_public_shares_item\` FOREIGN KEY (\`library_item_id\`) REFERENCES \`library_items\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_public_shares_user\` FOREIGN KEY (\`created_by_user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE RESTRICT
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`seo_blog_posts\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`deleted_at\` datetime(3) NULL,
        \`organization_id\` char(36) NOT NULL,
        \`brand_kit_id\` char(36) NULL,
        \`user_id\` char(36) NOT NULL,
        \`title\` varchar(255) NOT NULL,
        \`slug\` varchar(255) NOT NULL,
        \`target_keyword\` varchar(160) NOT NULL,
        \`language\` varchar(20) NOT NULL DEFAULT 'en-US',
        \`tone\` varchar(80) NOT NULL DEFAULT 'Editorial',
        \`outline_json\` json NULL,
        \`content_markdown\` mediumtext NULL,
        \`meta_description\` varchar(320) NULL,
        \`status\` enum('draft','generating','published') NOT NULL DEFAULT 'draft',
        \`word_count\` int NOT NULL DEFAULT 0,
        \`published_at\` datetime(3) NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`ux_seo_posts_org_slug\` (\`organization_id\`, \`slug\`),
        KEY \`idx_seo_posts_org_id\` (\`organization_id\`),
        CONSTRAINT \`fk_seo_posts_org\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_seo_posts_brand_kit\` FOREIGN KEY (\`brand_kit_id\`) REFERENCES \`brand_kits\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_seo_posts_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE RESTRICT
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`social_accounts\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`deleted_at\` datetime(3) NULL,
        \`organization_id\` char(36) NOT NULL,
        \`platform\` enum('meta','tiktok','youtube','instagram','linkedin','pinterest') NOT NULL,
        \`account_name\` varchar(160) NOT NULL,
        \`handle_or_summary\` varchar(255) NOT NULL,
        \`external_account_id\` varchar(160) NULL,
        \`channel_spec\` varchar(120) NOT NULL DEFAULT 'Feed & Reels',
        \`is_connected\` tinyint(1) NOT NULL DEFAULT 0,
        \`access_token_enc\` text NULL,
        \`refresh_token_enc\` text NULL,
        \`token_expires_at\` datetime(3) NULL,
        \`scopes_json\` json NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`ux_social_accounts_org_platform\` (\`organization_id\`, \`platform\`),
        KEY \`idx_social_accounts_org_id\` (\`organization_id\`),
        CONSTRAINT \`fk_social_accounts_org\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`ad_campaigns\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`deleted_at\` datetime(3) NULL,
        \`organization_id\` char(36) NOT NULL,
        \`project_id\` char(36) NULL,
        \`social_account_id\` char(36) NULL,
        \`library_item_id\` char(36) NULL,
        \`created_by_user_id\` char(36) NOT NULL,
        \`campaign_name\` varchar(200) NOT NULL,
        \`objective\` enum('conversions','traffic','awareness','leads') NOT NULL DEFAULT 'conversions',
        \`daily_budget_cents\` int NOT NULL DEFAULT 5000,
        \`currency\` varchar(8) NOT NULL DEFAULT 'USD',
        \`targeting_json\` json NULL,
        \`creative_config_json\` json NULL,
        \`external_campaign_id\` varchar(160) NULL,
        \`status\` enum('draft','scheduled','publishing','active','paused','failed') NOT NULL DEFAULT 'draft',
        \`published_at\` datetime(3) NULL,
        \`error_message\` text NULL,
        PRIMARY KEY (\`id\`),
        KEY \`idx_ad_campaigns_org_id\` (\`organization_id\`),
        CONSTRAINT \`fk_ad_campaigns_org\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_ad_campaigns_project\` FOREIGN KEY (\`project_id\`) REFERENCES \`projects\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_ad_campaigns_social\` FOREIGN KEY (\`social_account_id\`) REFERENCES \`social_accounts\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_ad_campaigns_item\` FOREIGN KEY (\`library_item_id\`) REFERENCES \`library_items\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_ad_campaigns_user\` FOREIGN KEY (\`created_by_user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE RESTRICT
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`providers\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`slug\` varchar(64) NOT NULL,
        \`display_name\` varchar(120) NOT NULL,
        \`capability\` enum('image','video','render','ugc','llm') NOT NULL,
        \`is_enabled\` tinyint(1) NOT NULL DEFAULT 1,
        \`priority\` int NOT NULL DEFAULT 100,
        \`health_status\` enum('healthy','degraded','down') NOT NULL DEFAULT 'healthy',
        \`base_url\` varchar(512) NULL,
        \`rate_limit_rpm\` int NOT NULL DEFAULT 60,
        \`timeout_ms\` int NOT NULL DEFAULT 60000,
        \`supports_fallback\` tinyint(1) NOT NULL DEFAULT 1,
        \`fallback_provider_slug\` varchar(64) NULL,
        \`description\` text NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`ux_providers_slug\` (\`slug\`),
        KEY \`idx_providers_capability_enabled\` (\`capability\`, \`is_enabled\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`provider_settings\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`provider_id\` char(36) NOT NULL,
        \`setting_key\` varchar(120) NOT NULL,
        \`setting_value_json\` json NULL,
        \`is_secret\` tinyint(1) NOT NULL DEFAULT 0,
        \`encrypted_value\` text NULL,
        \`environment\` varchar(32) NOT NULL DEFAULT 'all',
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`ux_provider_settings_key_env\` (\`provider_id\`, \`setting_key\`, \`environment\`),
        KEY \`idx_provider_settings_provider_id\` (\`provider_id\`),
        CONSTRAINT \`fk_provider_settings_provider\` FOREIGN KEY (\`provider_id\`) REFERENCES \`providers\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`queue_job_records\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`queue_name\` varchar(80) NOT NULL,
        \`bull_job_id\` varchar(120) NOT NULL,
        \`generation_job_id\` char(36) NULL,
        \`organization_id\` char(36) NULL,
        \`job_name\` varchar(120) NOT NULL,
        \`idempotency_key\` varchar(128) NULL,
        \`status\` enum('waiting','active','completed','failed','delayed','dead_letter') NOT NULL DEFAULT 'waiting',
        \`attempts_made\` int NOT NULL DEFAULT 0,
        \`max_attempts\` int NOT NULL DEFAULT 3,
        \`payload_json\` json NULL,
        \`result_json\` json NULL,
        \`failed_reason\` text NULL,
        \`stacktrace\` mediumtext NULL,
        \`next_retry_at\` datetime(3) NULL,
        \`processed_at\` datetime(3) NULL,
        \`finished_at\` datetime(3) NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`ux_queue_records_queue_job\` (\`queue_name\`, \`bull_job_id\`),
        KEY \`idx_queue_records_gen_job_id\` (\`generation_job_id\`),
        KEY \`idx_queue_records_org_id\` (\`organization_id\`),
        KEY \`idx_queue_records_status\` (\`status\`),
        CONSTRAINT \`fk_queue_records_gen_job\` FOREIGN KEY (\`generation_job_id\`) REFERENCES \`generation_jobs\` (\`id\`) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`webhook_events\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`source\` enum('stripe','heygen','creatify','shotstack','fal_ai','shopify') NOT NULL,
        \`external_event_id\` varchar(160) NOT NULL,
        \`event_type\` varchar(120) NOT NULL,
        \`signature_valid\` tinyint(1) NOT NULL DEFAULT 0,
        \`status\` enum('received','processing','processed','failed','ignored') NOT NULL DEFAULT 'received',
        \`headers_json\` json NULL,
        \`payload_json\` json NOT NULL,
        \`error_message\` text NULL,
        \`processed_at\` datetime(3) NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`ux_webhook_events_source_ext_id\` (\`source\`, \`external_event_id\`),
        KEY \`idx_webhook_events_status\` (\`status\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`admin_settings\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`setting_key\` varchar(120) NOT NULL,
        \`category\` enum('billing','limits','providers','security','system') NOT NULL DEFAULT 'system',
        \`value_json\` json NOT NULL,
        \`description\` varchar(280) NULL,
        \`is_public\` tinyint(1) NOT NULL DEFAULT 0,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`ux_admin_settings_key\` (\`setting_key\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`feature_flags\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`flag_key\` varchar(120) NOT NULL,
        \`name\` varchar(160) NOT NULL,
        \`description\` varchar(320) NULL,
        \`is_enabled\` tinyint(1) NOT NULL DEFAULT 0,
        \`rollout_pct\` tinyint unsigned NOT NULL DEFAULT 100,
        \`rules_json\` json NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`ux_feature_flags_key\` (\`flag_key\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`pricing_plans\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`slug\` varchar(48) NOT NULL,
        \`name\` varchar(80) NOT NULL,
        \`subtitle\` varchar(255) NOT NULL,
        \`monthly_price_cents\` int NOT NULL,
        \`annual_price_cents\` int NOT NULL,
        \`monthly_credits\` int NOT NULL,
        \`credits_badge\` varchar(64) NOT NULL,
        \`features_json\` json NOT NULL,
        \`is_highlighted\` tinyint(1) NOT NULL DEFAULT 0,
        \`is_active\` tinyint(1) NOT NULL DEFAULT 1,
        \`stripe_monthly_price_id\` varchar(120) NULL,
        \`stripe_annual_price_id\` varchar(120) NULL,
        \`sort_order\` int NOT NULL DEFAULT 0,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`ux_pricing_plans_slug\` (\`slug\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`subscriptions\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`deleted_at\` datetime(3) NULL,
        \`organization_id\` char(36) NOT NULL,
        \`plan_id\` char(36) NOT NULL,
        \`billing_cycle\` enum('monthly','annual') NOT NULL DEFAULT 'monthly',
        \`status\` enum('trialing','active','past_due','canceled','incomplete') NOT NULL DEFAULT 'active',
        \`stripe_customer_id\` varchar(120) NULL,
        \`stripe_subscription_id\` varchar(120) NULL,
        \`current_period_start\` datetime(3) NULL,
        \`current_period_end\` datetime(3) NULL,
        \`auto_renew\` tinyint(1) NOT NULL DEFAULT 1,
        \`cancel_at_period_end\` tinyint(1) NOT NULL DEFAULT 0,
        \`canceled_at\` datetime(3) NULL,
        \`card_brand\` varchar(32) NULL,
        \`card_last4\` varchar(4) NULL,
        \`card_expiry\` varchar(16) NULL,
        \`billing_email\` varchar(255) NULL,
        \`company_name\` varchar(160) NULL,
        \`tax_id\` varchar(64) NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`ux_subscriptions_org_id\` (\`organization_id\`),
        UNIQUE KEY \`ux_subscriptions_stripe_sub_id\` (\`stripe_subscription_id\`),
        KEY \`idx_subscriptions_status\` (\`status\`),
        CONSTRAINT \`fk_subscriptions_org\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_subscriptions_plan\` FOREIGN KEY (\`plan_id\`) REFERENCES \`pricing_plans\` (\`id\`) ON DELETE RESTRICT
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`payment_history\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`organization_id\` char(36) NOT NULL,
        \`subscription_id\` char(36) NULL,
        \`payment_type\` enum('subscription','credit_topup','payg_overage','refund') NOT NULL,
        \`stripe_invoice_id\` varchar(120) NULL,
        \`stripe_payment_intent_id\` varchar(120) NULL,
        \`stripe_checkout_session_id\` varchar(160) NULL,
        \`description\` varchar(255) NOT NULL,
        \`amount_cents\` int NOT NULL,
        \`currency\` varchar(8) NOT NULL DEFAULT 'USD',
        \`credits_granted\` int NOT NULL DEFAULT 0,
        \`status\` enum('pending','paid','failed','refunded') NOT NULL DEFAULT 'pending',
        \`invoice_url\` varchar(1024) NULL,
        \`paid_at\` datetime(3) NULL,
        PRIMARY KEY (\`id\`),
        KEY \`idx_payment_history_org_id\` (\`organization_id\`),
        KEY \`idx_payment_history_stripe_invoice\` (\`stripe_invoice_id\`),
        CONSTRAINT \`fk_payment_history_org\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_payment_history_sub\` FOREIGN KEY (\`subscription_id\`) REFERENCES \`subscriptions\` (\`id\`) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await queryRunner.query(`
      CREATE TABLE \`usage_logs\` (
        \`id\` char(36) NOT NULL,
        \`created_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        \`updated_at\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        \`created_by\` char(36) NULL,
        \`updated_by\` char(36) NULL,
        \`organization_id\` char(36) NOT NULL,
        \`user_id\` char(36) NULL,
        \`generation_job_id\` char(36) NULL,
        \`provider_slug\` varchar(64) NOT NULL,
        \`capability\` enum('image','video','render','ugc','llm','export') NOT NULL,
        \`action\` varchar(120) NOT NULL,
        \`credits_delta\` int NOT NULL,
        \`balance_after\` int NOT NULL,
        \`provider_cost_microcents\` bigint NOT NULL DEFAULT 0,
        \`billable_amount_cents\` int NOT NULL DEFAULT 0,
        \`units_consumed\` decimal(12,4) NOT NULL DEFAULT '1.0000',
        \`unit_type\` varchar(40) NOT NULL DEFAULT 'job',
        \`metadata_json\` json NULL,
        PRIMARY KEY (\`id\`),
        KEY \`idx_usage_logs_org_created\` (\`organization_id\`, \`created_at\`),
        KEY \`idx_usage_logs_gen_job_id\` (\`generation_job_id\`),
        CONSTRAINT \`fk_usage_logs_org\` FOREIGN KEY (\`organization_id\`) REFERENCES \`organizations\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_usage_logs_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_usage_logs_job\` FOREIGN KEY (\`generation_job_id\`) REFERENCES \`generation_jobs\` (\`id\`) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const tablesInReverseOrder = [
      'usage_logs',
      'payment_history',
      'subscriptions',
      'pricing_plans',
      'feature_flags',
      'admin_settings',
      'webhook_events',
      'queue_job_records',
      'provider_settings',
      'providers',
      'ad_campaigns',
      'social_accounts',
      'seo_blog_posts',
      'public_shares',
      'library_items',
      'renders',
      'ugc_jobs',
      'generated_videos',
      'generated_images',
      'generation_variants',
      'generation_jobs',
      'assets',
      'competitor_ads',
      'tracked_competitors',
      'products',
      'brand_kits',
      'projects',
      'organization_members',
      'organizations',
      'user_sessions',
      'user_oauth_identities',
      'users',
    ];

    for (const table of tablesInReverseOrder) {
      await queryRunner.query(`DROP TABLE IF EXISTS \`${table}\`;`);
    }
  }
}
