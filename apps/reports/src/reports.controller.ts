import { Body, Controller, Get, Headers, Param, Post, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { GenerateReportDto } from './dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { ParseObjectIdPipe } from './parse-object-id.pipe';
import { Public } from './public.decorator';
import { RequestLogInterceptor } from './request-log.interceptor';
import { ReportsService } from './reports.service';

@Controller()
@UseGuards(JwtAuthGuard)
@UseInterceptors(RequestLogInterceptor)
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  @Public() @Get('public/health') health() {
    return { status: 'ok', service: 'reports' };
  }

  @Public() @Get('public/latest') latest() {
    return this.service.latest();
  }

  @Post('generate')
  generate(@Req() request: any, @Body() dto: GenerateReportDto, @Headers('authorization') authorization?: string) {
    return this.service.generate(dto.from, dto.to, request.user.email, authorization);
  }

  @Get()
  list() {
    return this.service.list();
  }

  @Get(':id')
  get(@Param('id', ParseObjectIdPipe) id: string) {
    return this.service.get(id);
  }
}
