import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { CreatePollDto, ListPollsQuery } from './dto';
import { AuthUser, JwtAuthGuard } from './jwt-auth.guard';
import { NormalizePollPipe } from './normalize-poll.pipe';
import { ParseObjectIdPipe } from './parse-object-id.pipe';
import { PollsService } from './polls.service';
import { Public } from './public.decorator';
import { ResponseTimeInterceptor } from './response-time.interceptor';

type AuthedRequest = { user: AuthUser; headers: Record<string, string | undefined> };

@Controller()
@UseGuards(JwtAuthGuard)
@UseInterceptors(ResponseTimeInterceptor)
export class PollsController {
  constructor(private readonly service: PollsService) {}

  @Public() @Get('public/health')
  health() {
    return { status: 'ok', service: 'polls' };
  }

  @Public() @Get('public/stats')
  stats() {
    return this.service.stats();
  }

  @Public() @Get('public/open')
  open() {
    return this.service.openPublic();
  }

  @Get()
  list(@Query() query: ListPollsQuery, @Req() req: AuthedRequest) {
    return this.service.list(query, req.user.email);
  }

  /** Also called by the votes service to validate a poll and its options. */
  @Get(':id')
  get(@Param('id', ParseObjectIdPipe) id: string) {
    return this.service.get(id);
  }

  @Post()
  create(@Body(NormalizePollPipe) dto: CreatePollDto, @Req() req: AuthedRequest) {
    return this.service.create(dto, req.user.email);
  }

  @Patch(':id/close')
  close(@Param('id', ParseObjectIdPipe) id: string, @Req() req: AuthedRequest) {
    return this.service.close(id, req.user.email, req.headers.authorization);
  }
}
