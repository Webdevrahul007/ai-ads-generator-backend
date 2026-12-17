import type { OrgMemberRole, SystemRole } from '../../database/entities/identity.entities';

const ORG_ROLE_RANK: Record<OrgMemberRole, number> = {
  viewer: 1,
  editor: 2,
  admin: 3,
  owner: 4,
};

const SYSTEM_ROLE_RANK: Record<SystemRole, number> = {
  user: 1,
  admin: 2,
  super_admin: 3,
};

export function hasSystemRole(actual: SystemRole, requiredRoles: SystemRole[]): boolean {
  if (!requiredRoles.length) return true;
  if (actual === 'super_admin') return true;
  return requiredRoles.some((req) => SYSTEM_ROLE_RANK[actual] >= SYSTEM_ROLE_RANK[req]);
}

export function hasOrgRole(actual: OrgMemberRole, requiredRoles: OrgMemberRole[]): boolean {
  if (!requiredRoles.length) return true;
  return requiredRoles.some((req) => ORG_ROLE_RANK[actual] >= ORG_ROLE_RANK[req]);
}

export function canManageOrgRole(actorRole: OrgMemberRole, targetRole: OrgMemberRole): boolean {
  if (actorRole === 'owner') return true;
  if (actorRole === 'admin') return targetRole !== 'owner';
  return false;
}
