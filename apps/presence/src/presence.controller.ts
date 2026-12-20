import { Body, Controller, Get, Headers, HttpCode, Param, Post, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { CallerLogInterceptor } from './caller-log.interceptor';
import { HeartbeatDto } from './dto';
import { JwtAuthGuard, TokenUser } from './jwt-auth.guard';
import { ParseEmailPipe } from './parse-email.pipe';
import { Public } from './public.decorator';
import { PresenceService } from './presence.service';

@Controller()
@UseGuards(JwtAuthGuard)
@UseInterceptors(CallerLogInterceptor)
export class PresenceController {
  constructor(private readonly presence: PresenceService) {}

  @Public() @Get('public/health')
  health() {
    return { status: 'ok', service: 'presence' };
  }

  @Public() @Get('public/stats')
  stats() {
    return this.presence.stats();
  }

  /** The browser calls this every 20 s while a chat page is open. */
  @Post('heartbeat') @HttpCode(200)
  heartbeat(@Req() req: { user: TokenUser }, @Body() dto: HeartbeatDto, @Headers('user-agent') userAgent = '') {
    return this.presence.heartbeat(req.user.email, dto.userAgent ?? userAgent);
  }

  @Get('online')
  online() {
    return this.presence.online();
  }

  @Get('users/:email')
  user(@Param('email', ParseEmailPipe) email: string) {
    return this.presence.user(email);
  }
}
