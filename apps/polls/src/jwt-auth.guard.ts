import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { IS_PUBLIC_ROUTE } from './public.decorator';

export type AuthUser = { id: string; email: string; role: string };

/**
 * Guard for the polls service.
 * Reads the bearer token (Authorization header, or ?access_token= for EventSource clients),
 * verifies it with the shared JWT_SECRET and stores the user on request.user.
 * Routes marked with @Public() are let through without a token.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly jwt = new JwtService({ secret: process.env.JWT_SECRET || 'development-only-secret' });

  constructor(private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const open = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_ROUTE, [context.getHandler(), context.getClass()]);
    if (open) return true;

    const request = context.switchToHttp().getRequest();
    const token = this.extractToken(request);
    if (!token) throw new UnauthorizedException('Bearer token required');

    let payload: Partial<AuthUser>;
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired bearer token');
    }
    if (!payload.email) throw new UnauthorizedException('Token has no email claim');
    request.user = { id: payload.id ?? payload.email, email: payload.email, role: payload.role ?? 'member' };
    return true;
  }

  private extractToken(request: { headers: Record<string, string | undefined>; query?: Record<string, unknown> }) {
    const header = request.headers.authorization;
    if (header?.startsWith('Bearer ')) return header.slice(7).trim();
    const query = request.query?.access_token;
    return typeof query === 'string' && query ? query : undefined;
  }
}
