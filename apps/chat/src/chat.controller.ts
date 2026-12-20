import { Body, Controller, Get, Headers, Param, Post, Query, Req, Res, UseGuards, UseInterceptors } from '@nestjs/common';
import { ChatService } from './chat.service';
import { CreateChannelDto, SendMessageDto } from './dto';
import { JwtAuthGuard, TokenUser } from './jwt-auth.guard';
import { ParseAfterDatePipe, ParseLimitPipe, ParseObjectIdPipe } from './parse.pipe';
import { Public } from './public.decorator';
import { ResponseTimeInterceptor } from './response-time.interceptor';

type AuthedRequest = { user: TokenUser };

@Controller()
@UseGuards(JwtAuthGuard)
@UseInterceptors(ResponseTimeInterceptor)
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Public() @Get('public/health')
  health() {
    return { status: 'ok', service: 'chat' };
  }

  @Public() @Get('public/stats')
  stats() {
    return this.chat.stats();
  }

  @Get('channels')
  listChannels() {
    return this.chat.listChannels();
  }

  @Post('channels')
  createChannel(@Body() dto: CreateChannelDto, @Req() req: AuthedRequest, @Headers('authorization') authorization?: string) {
    return this.chat.createChannel(dto, req.user.email, authorization);
  }

  @Get('channels/:id/messages')
  history(@Param('id', ParseObjectIdPipe) id: string, @Query('limit', new ParseLimitPipe(50, 200)) limit: number) {
    return this.chat.history(id, limit);
  }

  @Post('channels/:id/messages')
  send(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: SendMessageDto, @Req() req: AuthedRequest) {
    return this.chat.send(id, dto, req.user.email);
  }

  /** Long poll: stays open up to 25 s; answers 200 [messages] as soon as there are any, else 200 []. */
  @Get('channels/:id/messages/poll')
  poll(
    @Param('id', ParseObjectIdPipe) id: string,
    @Query('after', ParseAfterDatePipe) after: Date,
    @Res({ passthrough: true }) res: { on(event: 'close', listener: () => void): void; setHeader(k: string, v: string): void },
  ) {
    // The response "close" event fires when the browser (or the gateway) drops the connection.
    // (request "close" is not used: in current Node it fires as soon as the request body is read.)
    const disconnected = new AbortController();
    res.on('close', () => disconnected.abort());
    res.setHeader('Cache-Control', 'no-store');
    return this.chat.poll(id, after, disconnected.signal);
  }

  @Get('channels/:id/online')
  online(@Param('id', ParseObjectIdPipe) id: string, @Headers('authorization') authorization?: string) {
    return this.chat.onlineInChannel(id, authorization);
  }
}
