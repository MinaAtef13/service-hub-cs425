import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';

/**
 * Interceptor: logs who called each route and how long it took. Service-to-service
 * calls are recognised by the X-Caller-Service header (e.g. "chat"), so the log
 * shows the chat -> presence integration happening. The duration is also returned
 * in an X-Response-Time header.
 */
@Injectable()
export class CallerLogInterceptor implements NestInterceptor {
  private readonly logger = new Logger('presence');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest();
    const response = http.getResponse();
    const caller = request.headers['x-caller-service'] ?? 'browser';
    const started = Date.now();
    const done = () => {
      const ms = Date.now() - started;
      if (!response.headersSent) response.setHeader('X-Response-Time', `${ms}ms`);
      this.logger.log(`${request.method} ${request.originalUrl ?? request.url} from=${caller} ${ms}ms`);
    };
    return next.handle().pipe(tap({ next: done, error: done }));
  }
}
