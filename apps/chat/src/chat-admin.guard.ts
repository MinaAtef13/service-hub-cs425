import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { isChatAdmin } from './admin';
import { TokenUser } from './jwt-auth.guard';

/**
 * Guard for the moderation routes (mute / kick). It runs after JwtAuthGuard, which already
 * put the logged-in user on request.user; this one only lets chat admins through (403 otherwise).
 */
@Injectable()
export class ChatAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const user = context.switchToHttp().getRequest<{ user?: TokenUser }>().user;
    if (!isChatAdmin(user?.email)) throw new ForbiddenException('Only a chat admin can do this');
    return true;
  }
}
