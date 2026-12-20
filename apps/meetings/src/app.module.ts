import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { IntegrationsClient } from './integrations.client';
import { JwtAuthGuard } from './jwt-auth.guard';
import { Meeting, MeetingSchema } from './meeting.schema';
import { MeetingsController } from './meetings.controller';
import { MeetingsService } from './meetings.service';
import { RequestLogInterceptor } from './request-log.interceptor';

@Module({
  imports: [
    MongooseModule.forRoot(process.env.MEETINGS_DATABASE_URL || 'mongodb://localhost:27017/meetings'),
    MongooseModule.forFeature([{ name: Meeting.name, schema: MeetingSchema }]),
  ],
  controllers: [MeetingsController],
  providers: [
    MeetingsService,
    IntegrationsClient,
    JwtAuthGuard,
    RequestLogInterceptor,
  ],
})
export class AppModule {}
