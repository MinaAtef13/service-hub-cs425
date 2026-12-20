import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';

/**
 * Custom interceptor: measures how long each request takes, adds an
 * "X-Response-Time" header and logs the line together with the calling
 * service (X-Caller-Service header, "client" when it came from a browser).
 */
@Injectable()
export class ResponseTimeInterceptor implements NestInterceptor {
  private readonly logger = new Logger('Polls');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest();
    const res = http.getResponse();
    const started = Date.now();
    const caller = req.headers['x-caller-service'] ?? 'client';

    const line = (status: number) =>
      `${req.method} ${req.originalUrl ?? req.url} from ${caller} -> ${status} in ${Date.now() - started}ms`;

    return next.handle().pipe(
      tap({
        next: () => {
          if (!res.headersSent) res.setHeader('X-Response-Time', `${Date.now() - started}ms`);
        },
        complete: () => this.logger.log(line(res.statusCode)),
        error: (err: { getStatus?: () => number }) => this.logger.warn(line(err.getStatus?.() ?? 500)),
      }),
    );
  }
}
