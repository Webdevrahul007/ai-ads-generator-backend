import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Request } from 'express';
import type { OrgMemberRole, SystemRole } from '../../database/entities/identity.entities';
import type { ActiveOrgContext, AuthenticatedUser } from './auth.types';

export const IS_PUBLIC_KEY = 'adcrex:is_public';
export const SYSTEM_ROLES_KEY = 'adcrex:system_roles';
export const ORG_ROLES_KEY = 'adcrex:org_roles';

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
export const Roles = (...roles: SystemRole[]) => SetMetadata(SYSTEM_ROLES_KEY, roles);
export const OrgRoles = (...roles: OrgMemberRole[]) => SetMetadata(ORG_ROLES_KEY, roles);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const req = ctx.switchToHttp().getRequest<Request & { user: AuthenticatedUser }>();
    return req.user;
  },
);

export const CurrentOrg = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): ActiveOrgContext => {
    const req = ctx.switchToHttp().getRequest<Request & { orgContext: ActiveOrgContext }>();
    return req.orgContext;
  },
);
