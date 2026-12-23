import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards, UseInterceptors } from '@nestjs/common';
import { BroadcastDto, CreateNotificationDto, ListNotificationsQuery } from './dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { NotificationsService } from './notifications.service';
import { ParseObjectIdPipe } from './parse-object-id.pipe';
import { Public } from './public.decorator';
import { CallerLogInterceptor } from './caller-log.interceptor';
import { Roles, RolesGuard } from './roles.guard';

/**
 * Teammates' services integrate with this one by calling
 *   POST {NOTIFICATIONS_URL}/notifications
 *   headers: Authorization: Bearer <the user's token>, X-Caller-Service: <their service name>
 *   body:    { recipientId, message, source, link? }
 */
@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
@UseInterceptors(CallerLogInterceptor)
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Public() @Get('public/health')
  health() {
    return { status: 'ok', service: 'notifications' };
  }

  @Public() @Get('public/stats')
  stats() {
    return this.service.stats();
  }

  @Get()
  list(@Query() query: ListNotificationsQuery, @Req() request: { user: { email: string } }) {
    return this.service.list(query, request.user.email);
  }

  @Post()
  create(@Body() dto: CreateNotificationDto) {
    return this.service.create(dto);
  }

  /** One notification for every user, for announcements. */
  @Post('broadcast') @Roles('admin', 'content_manager')
  broadcast(@Body() dto: BroadcastDto) {
    return this.service.broadcast(dto);
  }

  @Get('unread-count')
  unreadCount(@Req() request: { user: { email: string } }) {
    return this.service.unreadCount(request.user.email);
  }

  @Patch('read-all')
  markAllRead(@Req() request: { user: { email: string } }) {
    return this.service.markAllRead(request.user.email);
  }

  @Patch(':id/read')
  markRead(@Param('id', ParseObjectIdPipe) id: string, @Req() request: { user: { email: string } }) {
    return this.service.markRead(id, request.user.email);
  }
}
