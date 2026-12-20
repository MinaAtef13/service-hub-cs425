import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ActivitySchema, ActivityEvent } from './activity.schema';
import { ActivityController } from './activity.controller';
import { ActivityService } from './activity.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RequestLogInterceptor } from './request-log.interceptor';

@Module({
  imports: [
    MongooseModule.forRoot(process.env.ACTIVITY_DATABASE_URL || 'mongodb://localhost:27017/activity'),
    MongooseModule.forFeature([{ name: ActivityEvent.name, schema: ActivitySchema }]),
  ],
  controllers: [ActivityController],
  providers: [ActivityService, JwtAuthGuard, RequestLogInterceptor],
})
export class AppModule {}
