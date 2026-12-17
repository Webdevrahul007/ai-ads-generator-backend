import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseAuditEntity, SoftDeletableAuditEntity } from './base.entity';

export type SystemRole = 'user' | 'admin' | 'super_admin';
export type OAuthProvider = 'google' | 'github' | 'apple';
export type OrgMemberRole = 'owner' | 'admin' | 'editor' | 'viewer';
export type ProjectStatus = 'active' | 'archived';

export interface NotificationPrefs {
  renderComplete: boolean;
  weeklyDigest: boolean;
  competitorRadar: boolean;
}

@Entity({ name: 'users' })
export class UserEntity extends SoftDeletableAuditEntity {
  @Index('ux_users_email', { unique: true })
  @Column({ type: 'varchar', length: 255 })
  email: string;

  @Column({ name: 'password_hash', type: 'varchar', length: 255, nullable: true })
  passwordHash: string | null;

  @Column({ name: 'full_name', type: 'varchar', length: 160 })
  fullName: string;

  @Column({ name: 'avatar_url', type: 'varchar', length: 1024, nullable: true })
  avatarUrl: string | null;

  @Column({ type: 'varchar', length: 160, nullable: true })
  company: string | null;

  @Column({ name: 'job_role', type: 'varchar', length: 120, nullable: true })
  jobRole: string | null;

  @Column({ name: 'default_language', type: 'varchar', length: 20, default: 'en-US' })
  defaultLanguage: string;

  @Column({ type: 'varchar', length: 80, default: 'UTC' })
  timezone: string;

  @Column({
    name: 'system_role',
    type: 'enum',
    enum: ['user', 'admin', 'super_admin'],
    default: 'user',
  })
  systemRole: SystemRole;

  @Column({ name: 'email_verified_at', type: 'datetime', precision: 3, nullable: true })
  emailVerifiedAt: Date | null;

  @Column({ name: 'notification_prefs_json', type: 'json', nullable: true })
  notificationPrefsJson: NotificationPrefs | null;

  @Column({ name: 'last_login_at', type: 'datetime', precision: 3, nullable: true })
  lastLoginAt: Date | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;
}

@Entity({ name: 'user_oauth_identities' })
@Unique('ux_oauth_provider_subject', ['provider', 'providerUserId'])
export class UserOAuthIdentityEntity extends BaseAuditEntity {
  @Index('idx_oauth_user_id')
  @Column({ name: 'user_id', type: 'char', length: 36 })
  userId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;

  @Column({ type: 'enum', enum: ['google', 'github', 'apple'] })
  provider: OAuthProvider;

  @Column({ name: 'provider_user_id', type: 'varchar', length: 255 })
  providerUserId: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  email: string | null;

  @Column({ name: 'access_token_enc', type: 'text', nullable: true })
  accessTokenEnc: string | null;

  @Column({ name: 'refresh_token_enc', type: 'text', nullable: true })
  refreshTokenEnc: string | null;
}

@Entity({ name: 'user_sessions' })
export class UserSessionEntity extends BaseAuditEntity {
  @Index('idx_sessions_user_id')
  @Column({ name: 'user_id', type: 'char', length: 36 })
  userId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;

  @Index('ux_sessions_refresh_hash', { unique: true })
  @Column({ name: 'refresh_token_hash', type: 'varchar', length: 128 })
  refreshTokenHash: string;

  @Column({ name: 'user_agent', type: 'varchar', length: 512, nullable: true })
  userAgent: string | null;

  @Column({ name: 'ip_address', type: 'varchar', length: 64, nullable: true })
  ipAddress: string | null;

  @Column({ name: 'remember_me', type: 'boolean', default: false })
  rememberMe: boolean;

  @Index('idx_sessions_expires_at')
  @Column({ name: 'expires_at', type: 'datetime', precision: 3 })
  expiresAt: Date;

  @Column({ name: 'revoked_at', type: 'datetime', precision: 3, nullable: true })
  revokedAt: Date | null;
}

@Entity({ name: 'organizations' })
export class OrganizationEntity extends SoftDeletableAuditEntity {
  @Column({ type: 'varchar', length: 160 })
  name: string;

  @Index('ux_organizations_slug', { unique: true })
  @Column({ type: 'varchar', length: 160 })
  slug: string;

  @Index('idx_organizations_owner_id')
  @Column({ name: 'owner_id', type: 'char', length: 36 })
  ownerId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'owner_id' })
  owner: UserEntity;

  @Column({ name: 'credit_balance', type: 'int', default: 0 })
  creditBalance: number;

  @Column({ name: 'payg_enabled', type: 'boolean', default: false })
  paygEnabled: boolean;

  @Column({ name: 'payg_spending_cap_cents', type: 'int', default: 50000 })
  paygSpendingCapCents: number;

  @Index('ux_organizations_stripe_customer', { unique: true })
  @Column({ name: 'stripe_customer_id', type: 'varchar', length: 120, nullable: true })
  stripeCustomerId: string | null;

  @Column({ name: 'default_brand_kit_id', type: 'char', length: 36, nullable: true })
  defaultBrandKitId: string | null;

  @Column({ name: 'shopify_domain', type: 'varchar', length: 255, nullable: true })
  shopifyDomain: string | null;

  @Column({ name: 'shopify_access_token_enc', type: 'text', nullable: true })
  shopifyAccessTokenEnc: string | null;

  @Column({ name: 'settings_json', type: 'json', nullable: true })
  settingsJson: Record<string, unknown> | null;
}

@Entity({ name: 'organization_members' })
@Unique('ux_org_member_org_user', ['organizationId', 'userId'])
export class OrganizationMemberEntity extends BaseAuditEntity {
  @Index('idx_org_members_org_id')
  @Column({ name: 'organization_id', type: 'char', length: 36 })
  organizationId: string;

  @ManyToOne(() => OrganizationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: OrganizationEntity;

  @Index('idx_org_members_user_id')
  @Column({ name: 'user_id', type: 'char', length: 36 })
  userId: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;

  @Column({ type: 'enum', enum: ['owner', 'admin', 'editor', 'viewer'], default: 'editor' })
  role: OrgMemberRole;

  @Column({ name: 'invited_by', type: 'char', length: 36, nullable: true })
  invitedBy: string | null;

  @Column({ name: 'joined_at', type: 'datetime', precision: 3, nullable: true })
  joinedAt: Date | null;
}

@Entity({ name: 'projects' })
@Unique('ux_projects_org_slug', ['organizationId', 'slug'])
export class ProjectEntity extends SoftDeletableAuditEntity {
  @Index('idx_projects_org_id')
  @Column({ name: 'organization_id', type: 'char', length: 36 })
  organizationId: string;

  @ManyToOne(() => OrganizationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: OrganizationEntity;

  @Column({ type: 'varchar', length: 160 })
  name: string;

  @Column({ type: 'varchar', length: 160 })
  slug: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ name: 'default_brand_kit_id', type: 'char', length: 36, nullable: true })
  defaultBrandKitId: string | null;

  @Column({ type: 'enum', enum: ['active', 'archived'], default: 'active' })
  status: ProjectStatus;
}
