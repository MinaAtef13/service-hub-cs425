import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { rateLimit } from './rate-limit';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.enableCors();
  app.use(rateLimit());
  // Uploaded pictures (max 1 MB) arrive base64-encoded inside JSON.
  app.useBodyParser('json', { limit: '3mb' });
  app.setGlobalPrefix('api');
  await app.listen(process.env.GATEWAY_PORT || 3000);
}
bootstrap();
