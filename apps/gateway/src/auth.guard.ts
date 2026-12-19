import { CanActivate, ExecutionContext, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { findService, serviceBaseUrl, SERVICES } from './services.registry';

/**
 * Protects every proxied route with a bearer token verified by the Auth Service.
 *
 * Open (no token needed):
 *   - every /api/auth/... route
 *   - any path whose second segment is "public", e.g. /api/tasks/public/stats
 *     (used by SSG/ISR pages, health checks and incoming webhooks)
 *
 * The token may come from the Authorization header or, for EventSource (SSE)
 * clients that cannot set headers, from the ?access_token= query parameter.
 */
@Injectable()
export class BearerTokenGuard implements CanActivate {
  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<Request>();
    const [serviceName, second] = pathSegments(req);

    const entry = findService(serviceName);
    if (!entry) throw new NotFoundException(`Unknown service "${serviceName}". Known: ${SERVICES.map((s) => s.name).join(', ')}`);
    if (entry.public || second === 'public') return true;

    const authorization = bearerFrom(req);
    if (!authorization) throw new UnauthorizedException('Bearer token required');

    const auth = findService('auth')!;
    const response = await fetch(`${serviceBaseUrl(auth)}/auth/verify`, {
      method: 'POST',
      headers: { authorization },
    });
    if (!response.ok) throw new UnauthorizedException('Invalid or expired bearer token');

    // Make the token available to the proxy even when it came from the query string.
    req.headers.authorization = authorization;
    return true;
  }
}

function pathSegments(req: Request): string[] {
  return req.path.replace(/^\/api\/?/, '').split('/').filter(Boolean);
}

export function bearerFrom(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header;
  const query = req.query.access_token;
  if (typeof query === 'string' && query) return `Bearer ${query}`;
  return undefined;
}
