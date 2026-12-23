import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule as WebhooksModule } from '../../webhooks/src/app.module';
import { hosted } from './hosted';

/**
 * Start file for Vercel only: webhooks, shop and social in one function, because the free plan allows
 * 12 functions per deployment and all of them are used. Everywhere else each service runs alone with
 * its own main.ts. The addresses are the same in both cases: /webhooks/..., /shop/..., /social/...
 */
async function bootstrap() {
  const app = await NestFactory.create(WebhooksModule, { rawBody: true });
  // Before the body parser of webhooks, so the hosted services read their requests themselves.
  app.use(hosted('shop', async () => (await import('../../shop/src/app.module')).AppModule));
  app.use(hosted('social', async () => (await import('../../social/src/app.module')).AppModule));
  app.enableCors();
  app.setGlobalPrefix('webhooks');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.listen(process.env.WEBHOOKS_PORT || process.env.PORT || 3018);
}

bootstrap();
