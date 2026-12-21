import { Body, Controller, Get, Headers, HttpCode, Param, Post, Query, Req, Res, UseGuards, UseInterceptors } from '@nestjs/common';
import { isChatAdmin } from './admin';
import { ChatAdminGuard } from './chat-admin.guard';
import { ChatService } from './chat.service';
import { CreateChannelDto, ModerationTargetDto, MuteUserDto, SendMessageDto } from './dto';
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

  /** Who am I in the chat: the live page uses `admin` to show the mute / kick tools. */
  @Get('me')
  me(@Req() req: AuthedRequest) {
    return { email: req.user.email, admin: isChatAdmin(req.user.email) };
  }

  @Get('channels')
  listChannels(@Req() req: AuthedRequest) {
    return this.chat.listChannels(req.user.email);
  }

  @Post('channels')
  createChannel(@Body() dto: CreateChannelDto, @Req() req: AuthedRequest, @Headers('authorization') authorization?: string) {
    return this.chat.createChannel(dto, req.user.email, authorization);
  }

  @Get('channels/:id/messages')
  history(@Param('id', ParseObjectIdPipe) id: string, @Query('limit', new ParseLimitPipe(50, 200)) limit: number, @Req() req: AuthedRequest) {
    return this.chat.history(id, limit, req.user.email);
  }

  @Post('channels/:id/messages')
  send(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: SendMessageDto, @Req() req: AuthedRequest, @Headers('authorization') authorization?: string) {
    return this.chat.send(id, dto, req.user.email, authorization);
  }

  /** Long poll: stays open up to 25 s; answers 200 [messages] as soon as there are any, else 200 []. */
  @Get('channels/:id/messages/poll')
  poll(
    @Param('id', ParseObjectIdPipe) id: string,
    @Query('after', ParseAfterDatePipe) after: Date,
    @Req() req: AuthedRequest,
    @Res({ passthrough: true }) res: { on(event: 'close', listener: () => void): void; setHeader(k: string, v: string): void },
  ) {
    // The response "close" event fires when the browser (or the gateway) drops the connection.
    // (request "close" is not used: in current Node it fires as soon as the request body is read.)
    const disconnected = new AbortController();
    res.on('close', () => disconnected.abort());
    res.setHeader('Cache-Control', 'no-store');
    return this.chat.poll(id, after, disconnected.signal, req.user.email);
  }

  @Get('channels/:id/online')
  online(@Param('id', ParseObjectIdPipe) id: string, @Req() req: AuthedRequest, @Headers('authorization') authorization?: string) {
    return this.chat.onlineInChannel(id, req.user.email, authorization);
  }

  // ---------- moderation: chat admins only (ChatAdminGuard -> 403 for everyone else) ----------

  @Get('channels/:id/moderation')
  @UseGuards(ChatAdminGuard)
  moderation(@Param('id', ParseObjectIdPipe) id: string) {
    return this.chat.moderation(id);
  }

  @Post('channels/:id/mute')
  @HttpCode(200)
  @UseGuards(ChatAdminGuard)
  mute(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: MuteUserDto) {
    return this.chat.mute(id, dto.email, dto.minutes);
  }

  @Post('channels/:id/unmute')
  @HttpCode(200)
  @UseGuards(ChatAdminGuard)
  unmute(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: ModerationTargetDto) {
    return this.chat.unmute(id, dto.email);
  }

  @Post('channels/:id/kick')
  @HttpCode(200)
  @UseGuards(ChatAdminGuard)
  kick(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: ModerationTargetDto) {
    return this.chat.kick(id, dto.email);
  }

  @Post('channels/:id/unkick')
  @HttpCode(200)
  @UseGuards(ChatAdminGuard)
  unkick(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: ModerationTargetDto) {
    return this.chat.unkick(id, dto.email);
  }
}
