import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtAuthGuard } from './jwt-auth.guard';
import { Report, ReportSchema } from './report.schema';
import { RequestLogInterceptor } from './request-log.interceptor';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({
  imports: [
    MongooseModule.forRoot(process.env.REPORTS_DATABASE_URL || 'mongodb://localhost:27017/reports'),
    MongooseModule.forFeature([{ name: Report.name, schema: ReportSchema }]),
  ],
  controllers: [ReportsController],
  providers: [ReportsService, JwtAuthGuard, RequestLogInterceptor],
})
export class AppModule {}
