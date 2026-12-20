import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CallerLogInterceptor } from './caller-log.interceptor';
import { Presence, PresenceSchema } from './presence.schema';
import { PresenceController } from './presence.controller';
import { PresenceService } from './presence.service';

/** Module: the presence service with its own MongoDB database "presence". */
@Module({
  imports: [
    MongooseModule.forRoot(process.env.PRESENCE_DATABASE_URL || 'mongodb://localhost:27017/presence'),
    MongooseModule.forFeature([{ name: Presence.name, schema: PresenceSchema }]),
  ],
  controllers: [PresenceController],
  providers: [PresenceService, CallerLogInterceptor],
})
export class AppModule {}
