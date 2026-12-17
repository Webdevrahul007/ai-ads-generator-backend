import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { SYSTEM_ROLES_KEY } from '../../../common/auth/auth.decorators';
import type { AuthenticatedUser } from '../../../common/auth/auth.types';
import { hasSystemRole } from '../../../common/auth/rbac.util';
import type { SystemRole } from '../../../database/entities/identity.entities';

@Injectable()
export class SystemRolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<SystemRole[] | undefined>(
      SYSTEM_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const req = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    if (!req.user) {
      throw new ForbiddenException('Authentication required.');
    }

    if (!hasSystemRole(req.user.systemRole, requiredRoles)) {
      throw new ForbiddenException('Insufficient administrative privileges.');
    }

    return true;
  }
}
