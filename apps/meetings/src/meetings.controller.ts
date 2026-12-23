import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { Request } from 'express';
import { CreateMeetingDto, ListMeetingsQuery } from './dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { MeetingsService } from './meetings.service';
import { ParseObjectIdPipe } from './parse-object-id.pipe';
import { Public } from './public.decorator';
import { RequestLogInterceptor } from './request-log.interceptor';

type AuthenticatedRequest = Request & {
  user: { id: string; email: string; role: string };
};

@Controller()
@UseGuards(JwtAuthGuard)
@UseInterceptors(RequestLogInterceptor)
export class MeetingsController {
  constructor(private readonly service: MeetingsService) {}

  @Public()
  @Get('public/health')
  health() {
    return { status: 'ok', service: 'meetings' };
  }

  @Public()
  @Get('public/stats')
  stats() {
    return this.service.stats();
  }

  @Get()
  list(
    @Query() query: ListMeetingsQuery,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.list(request.user.email, query);
  }

  @Get(':id')
  get(@Param('id', ParseObjectIdPipe) id: string) {
    return this.service.get(id);
  }

  @Post()
  create(
    @Body() dto: CreateMeetingDto,
    @Req() request: AuthenticatedRequest,
    @Headers('authorization') authorization?: string,
  ) {
    return this.service.create(dto, request.user, authorization);
  }

  @Patch(':id/cancel')
  cancel(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @Headers('authorization') authorization?: string,
  ) {
    return this.service.cancel(id, request.user.email, authorization);
  }
}
