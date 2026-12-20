import { Body, Controller, Get, Headers, Post, Query, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { StartTimeDto } from './dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { Public } from './public.decorator';
import { RequestLogInterceptor } from './request-log.interceptor';
import { TimelogsService } from './timelogs.service';

@Controller()
@UseGuards(JwtAuthGuard)
@UseInterceptors(RequestLogInterceptor)
export class TimelogsController {
  constructor(private readonly service: TimelogsService) {}

  @Public() @Get('public/health') health() {
    return { status: 'ok', service: 'timelogs' };
  }

  @Public() @Get('public/stats') stats() {
    return this.service.stats();
  }

  @Post('start')
  start(@Req() request: any, @Body() dto: StartTimeDto, @Headers('authorization') authorization?: string) {
    return this.service.start(request.user.email, dto.taskId, dto.note, authorization);
  }

  @Post('stop')
  stop(@Req() request: any) {
    return this.service.stop(request.user.email);
  }

  @Get()
  list(
    @Req() request: any,
    @Headers('x-caller-service') callerService?: string,
    @Query('userId') userId?: string,
    @Query('all') all?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const includeAllUsers = all === 'true' || callerService === 'reports';
    return this.service.list({
      userId: includeAllUsers ? undefined : (userId || request.user.email),
      from,
      to,
    });
  }

  @Get('active')
  active() {
    return this.service.active();
  }
}
