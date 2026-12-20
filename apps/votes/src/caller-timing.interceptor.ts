import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { finalize, Observable, tap } from 'rxjs';

/**
 * Custom interceptor for the votes service.
 *  - normal requests: adds "X-Response-Time" and logs method, path, caller service, status and duration
 *  - SSE streams: logs when the stream opens and how long it stayed open when it closes
 */
@Injectable()
export class CallerTimingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('Votes');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse();
    const started = Date.now();
    const caller = req.headers['x-caller-service'] ?? 'client';
    const path = String(req.originalUrl ?? req.url).replace(/access_token=[^&]+/, 'access_token=***');

    if (String(req.headers.accept ?? '').includes('text/event-stream')) {
      this.logger.log(`SSE open ${path} by ${req.user?.email ?? 'unknown'}`);
      return next.handle().pipe(finalize(() => this.logger.log(`SSE closed ${path} after ${Math.round((Date.now() - started) / 1000)}s`)));
    }

    const line = (status: number) => `${req.method} ${path} from ${caller} -> ${status} in ${Date.now() - started}ms`;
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
