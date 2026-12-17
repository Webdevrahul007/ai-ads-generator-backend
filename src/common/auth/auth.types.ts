import type { OrgMemberRole, SystemRole } from '../../database/entities/identity.entities';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  systemRole: SystemRole;
  sessionId: string;
}

export interface JwtAccessPayload {
  sub: string;
  email: string;
  fullName: string;
  systemRole: SystemRole;
  sid: string;
  type: 'access';
}

export interface ActiveOrgContext {
  organizationId: string;
  role: OrgMemberRole;
}
