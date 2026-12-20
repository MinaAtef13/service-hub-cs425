import { Body, Controller, Get, MessageEvent, Param, Post, Req, Sse, UseGuards, UseInterceptors } from '@nestjs/common';
import { Observable } from 'rxjs';
import { CallerTimingInterceptor } from './caller-timing.interceptor';
import { CastVoteDto } from './dto';
import { JwtAuthGuard, Voter } from './jwt-auth.guard';
import { ParseObjectIdPipe } from './parse-object-id.pipe';
import { Public } from './public.decorator';
import { resultsStream } from './results-stream';
import { VotesService } from './votes.service';

type AuthedRequest = { user: Voter; headers: Record<string, string | undefined> };

@Controller()
@UseGuards(JwtAuthGuard)
@UseInterceptors(CallerTimingInterceptor)
export class VotesController {
  constructor(private readonly service: VotesService) {}

  @Public() @Get('public/health')
  health() {
    return { status: 'ok', service: 'votes' };
  }

  @Public() @Get('public/stats')
  stats() {
    return this.service.stats();
  }

  @Post()
  cast(@Body() dto: CastVoteDto, @Req() req: AuthedRequest) {
    return this.service.cast(dto, req.user.email, req.headers.authorization);
  }

  @Get('mine')
  mine(@Req() req: AuthedRequest) {
    return this.service.mine(req.user.email);
  }

  @Get('results/:pollId')
  results(@Param('pollId', ParseObjectIdPipe) pollId: string) {
    return this.service.tally(pollId);
  }

  /** Real-time feature: Server-Sent Events with the live tally of one poll (event type "results"). */
  @Sse('stream/:pollId')
  stream(@Param('pollId', ParseObjectIdPipe) pollId: string): Observable<MessageEvent> {
    return resultsStream(pollId, this.service.results$, (id) => this.service.tally(id));
  }
}
