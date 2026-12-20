import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';

/**
 * Interceptor: measures how long each request took, logs it, and returns it to the
 * caller in an "X-Response-Time" header. For long-poll requests this makes the
 * waiting time visible in DevTools (e.g. 25003ms on a timeout, ~1000ms when a message arrives).
 */
@Injectable()
export class ResponseTimeInterceptor implements NestInterceptor {
  private readonly logger = new Logger('chat');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest();
    const response = http.getResponse();
    const started = Date.now();
    const done = () => {
      const ms = Date.now() - started;
      if (!response.headersSent) response.setHeader('X-Response-Time', `${ms}ms`);
      this.logger.log(`${request.method} ${request.originalUrl ?? request.url} ${ms}ms`);
    };
    return next.handle().pipe(tap({ next: done, error: done }));
  }
}
