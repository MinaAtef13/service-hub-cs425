import { Body, Controller, Get, Headers, Post, Query, UseGuards, UseInterceptors } from '@nestjs/common';
import { ActivityService } from './activity.service';
import { CreateActivityDto } from './dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { ParseSincePipe } from './parse-since.pipe';
import { Public } from './public.decorator';
import { RequestLogInterceptor } from './request-log.interceptor';

@Controller()
@UseGuards(JwtAuthGuard)
@UseInterceptors(RequestLogInterceptor)
export class ActivityController {
  constructor(private readonly service: ActivityService) {}

  @Public()
  @Get('public/health')
  health() {
    return { status: 'ok', service: 'activity' };
  }

  @Public()
  @Get('public/stats')
  stats() {
    return this.service.stats();
  }

  @Get()
  list(
    @Query('since', ParseSincePipe) since: Date | undefined,
    @Headers('authorization') authorization?: string,
  ) {
    return this.service.list(since, authorization);
  }

  @Post()
  create(@Body() dto: CreateActivityDto) {
    return this.service.create(dto);
  }

  @Post('sync/tasks')
  syncTasks(@Headers('authorization') authorization?: string) {
    return this.service.syncTasks(authorization);
  }
}
