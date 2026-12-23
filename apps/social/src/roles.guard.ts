import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

const ROLES_KEY = 'roles';
/** Allows a route only for these roles. The role is part of the token that the Auth Service signed. */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

/** Runs after JwtAuthGuard, which puts the verified user on the request. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext) {
    const roles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [context.getHandler(), context.getClass()]);
    if (!roles?.length) return true;
    // Without its own secret a production server would accept tokens that anybody can sign.
    if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) throw new ForbiddenException('JWT_SECRET is not set on this server');
    if (!roles.includes(context.switchToHttp().getRequest().user?.role)) throw new ForbiddenException('You are not allowed to do this');
    return true;
  }
}
