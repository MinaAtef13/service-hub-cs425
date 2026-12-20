import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();
  // Every route starts with /chat, so the gateway path /api/chat/... maps 1:1 onto this service.
  app.setGlobalPrefix('chat');
  // Global pipe: validates every request body against its DTO and strips unknown fields.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.listen(process.env.CHAT_PORT || process.env.PORT || 3013);
}
bootstrap();
