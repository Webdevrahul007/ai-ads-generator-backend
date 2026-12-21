import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CompetitorAdStyleFields1734500000000 implements MigrationInterface {
  name = 'CompetitorAdStyleFields1734500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`competitor_ads\`
        ADD COLUMN \`full_script\` text NULL AFTER \`hook\`,
        ADD COLUMN \`cta_label\` varchar(64) NULL AFTER \`full_script\`,
        ADD COLUMN \`pitch_angle\` varchar(120) NULL AFTER \`cta_label\`,
        ADD COLUMN \`tone\` varchar(80) NULL AFTER \`pitch_angle\`,
        ADD COLUMN \`visual_style\` varchar(255) NULL AFTER \`tone\`,
        ADD COLUMN \`pacing\` varchar(80) NULL AFTER \`visual_style\`,
        ADD COLUMN \`ad_url\` varchar(1024) NULL AFTER \`pacing\`,
        ADD COLUMN \`video_url\` varchar(1024) NULL AFTER \`ad_url\`;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`competitor_ads\`
        DROP COLUMN \`video_url\`,
        DROP COLUMN \`ad_url\`,
        DROP COLUMN \`pacing\`,
        DROP COLUMN \`visual_style\`,
        DROP COLUMN \`tone\`,
        DROP COLUMN \`pitch_angle\`,
        DROP COLUMN \`cta_label\`,
        DROP COLUMN \`full_script\`;
    `);
  }
}
