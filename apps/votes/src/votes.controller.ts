import { Body, Controller, Get, Param, Post, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { CallerTimingInterceptor } from './caller-timing.interceptor';
import { CastVoteDto } from './dto';
import { JwtAuthGuard, Voter } from './jwt-auth.guard';
import { ParseObjectIdPipe } from './parse-object-id.pipe';
import { Public } from './public.decorator';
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
}
