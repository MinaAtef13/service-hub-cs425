import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RequestLogInterceptor } from './request-log.interceptor';
import { Timelog, TimelogSchema } from './timelog.schema';
import { TimelogsController } from './timelogs.controller';
import { TimelogsService } from './timelogs.service';

@Module({
  imports: [
    MongooseModule.forRoot(process.env.TIMELOGS_DATABASE_URL || 'mongodb://localhost:27017/timelogs'),
    MongooseModule.forFeature([{ name: Timelog.name, schema: TimelogSchema }]),
  ],
  controllers: [TimelogsController],
  providers: [TimelogsService, JwtAuthGuard, RequestLogInterceptor],
})
export class AppModule {}
