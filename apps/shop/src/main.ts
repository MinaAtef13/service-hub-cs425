import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.enableCors();
  // Uploaded pictures (max 1 MB) arrive base64-encoded inside JSON.
  app.useBodyParser('json', { limit: '3mb' });
  app.setGlobalPrefix('shop');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.listen(process.env.SHOP_PORT || 3023);
}
bootstrap();
