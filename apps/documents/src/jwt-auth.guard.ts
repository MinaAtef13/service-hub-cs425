import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { IS_PUBLIC } from './public.decorator';

type JwtClaims = { id?: unknown; email?: unknown; role?: unknown };
export type AuthenticatedUser = { id: string; email: string; role: string };
export type AuthenticatedRequest = {
  headers: { authorization?: string };
  user?: AuthenticatedUser;
};

@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly jwt = new JwtService({ secret: process.env.JWT_SECRET || 'development-only-secret' });

  constructor(private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [context.getHandler(), context.getClass()]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('Bearer token required');

    let claims: JwtClaims;
    try {
      claims = await this.jwt.verifyAsync<JwtClaims>(header.slice(7));
    } catch {
      throw new UnauthorizedException('Invalid or expired bearer token');
    }

    if (typeof claims.email !== 'string' || !claims.email) {
      throw new UnauthorizedException('Bearer token does not contain a user email');
    }
    request.user = {
      id: typeof claims.id === 'string' ? claims.id : claims.email,
      email: claims.email,
      role: typeof claims.role === 'string' ? claims.role : 'member',
    };
    return true;
  }
}
