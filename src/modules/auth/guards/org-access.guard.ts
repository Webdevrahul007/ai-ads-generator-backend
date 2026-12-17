import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import type { Request } from 'express';
import { Repository } from 'typeorm';
import { ORG_ROLES_KEY } from '../../../common/auth/auth.decorators';
import type { ActiveOrgContext, AuthenticatedUser } from '../../../common/auth/auth.types';
import { hasOrgRole } from '../../../common/auth/rbac.util';
import { RequestContext } from '../../../common/context/request-context';
import {
  OrganizationMemberEntity,
  type OrgMemberRole,
} from '../../../database/entities/identity.entities';

@Injectable()
export class OrgAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectRepository(OrganizationMemberEntity)
    private readonly memberRepo: Repository<OrganizationMemberEntity>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthenticatedUser; orgContext?: ActiveOrgContext }>();

    if (!req.user) {
      throw new ForbiddenException('Authentication required.');
    }

    const orgId =
      (typeof req.params?.orgId === 'string' && req.params.orgId) ||
      (typeof req.headers['x-organization-id'] === 'string' && req.headers['x-organization-id']) ||
      '';

    if (!orgId.trim()) {
      throw new BadRequestException('Workspace organization ID is required.');
    }

    const requiredRoles =
      this.reflector.getAllAndOverride<OrgMemberRole[] | undefined>(ORG_ROLES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    const membership = await this.memberRepo.findOne({
      where: { organizationId: orgId, userId: req.user.id },
    });

    if (!membership) {
      throw new ForbiddenException('You do not have access to this workspace.');
    }

    if (requiredRoles.length > 0 && !hasOrgRole(membership.role, requiredRoles)) {
      throw new ForbiddenException(
        `Workspace role "${membership.role}" cannot perform this action.`,
      );
    }

    req.orgContext = {
      organizationId: orgId,
      role: membership.role,
    };

    RequestContext.setIdentity({ userId: req.user.id, organizationId: orgId });
    return true;
  }
}
