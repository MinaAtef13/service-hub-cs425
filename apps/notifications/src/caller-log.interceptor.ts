import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';

/** Interceptor: logs each request with its duration and which service called it (X-Caller-Service). */
@Injectable()
export class CallerLogInterceptor implements NestInterceptor {
  private readonly logger = new Logger('Notifications');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest();
    const started = Date.now();
    const caller = req.headers['x-caller-service'] ?? 'client';
    return next.handle().pipe(tap(() => this.logger.log(`${req.method} ${req.url} from ${caller} in ${Date.now() - started}ms`)));
  }
}
