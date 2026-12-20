import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { OPEN_ROUTE_KEY } from './public.decorator';

export type Voter = { id: string; email: string; role: string };

/**
 * Guard for the votes service. Accepts the token from the Authorization header,
 * or from ?access_token= because the browser's EventSource (SSE) cannot send headers.
 * The verified user is stored on request.user; its email is the voter id.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly jwt = new JwtService({ secret: process.env.JWT_SECRET || 'development-only-secret' });

  constructor(private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(OPEN_ROUTE_KEY, [context.getHandler(), context.getClass()])) return true;

    const request = context.switchToHttp().getRequest();
    const header: string | undefined = request.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : typeof request.query?.access_token === 'string' ? request.query.access_token : '';
    if (!token) throw new UnauthorizedException('Bearer token required');

    try {
      const payload = await this.jwt.verifyAsync<Partial<Voter>>(token);
      if (!payload.email) throw new Error('no email claim');
      request.user = { id: payload.id ?? payload.email, email: payload.email, role: payload.role ?? 'member' } satisfies Voter;
      // Keep the header so calls to the polls service can forward it.
      request.headers.authorization = `Bearer ${token}`;
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired bearer token');
    }
  }
}
