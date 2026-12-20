import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();
  // Every route starts with /presence, matching the gateway path /api/presence/...
  app.setGlobalPrefix('presence');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.listen(process.env.PRESENCE_PORT || process.env.PORT || 3014);
}
bootstrap();
