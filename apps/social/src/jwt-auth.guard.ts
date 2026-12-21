import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { IS_PUBLIC_ROUTE } from './public.decorator';

export interface TokenUser {
  id: string;
  email: string;
  role: string;
}

/**
 * Guard: every social route needs "Authorization: Bearer <jwt>" signed with JWT_SECRET
 * by the Auth Service. The decoded user is stored on request.user; routes marked
 * @Public() are let through without a token.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly jwt = new JwtService({ secret: process.env.JWT_SECRET || 'development-only-secret' });

  constructor(private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const open = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_ROUTE, [context.getHandler(), context.getClass()]);
    if (open) return true;

    const request = context.switchToHttp().getRequest();
    const [scheme, token] = String(request.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException('Bearer token required');

    let payload: Partial<TokenUser>;
    try {
      payload = await this.jwt.verifyAsync<TokenUser>(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired bearer token');
    }
    if (!payload.email) throw new UnauthorizedException('Token has no email');
    request.user = { id: payload.id ?? payload.email, email: payload.email, role: payload.role ?? 'member' } satisfies TokenUser;
    return true;
  }
}
