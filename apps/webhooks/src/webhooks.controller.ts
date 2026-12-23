import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { Request } from 'express';
import {
  CreateSubscriptionDto,
  DeliveriesQuery,
  DispatchDto,
} from './dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { ParseObjectIdPipe } from './parse-object-id.pipe';
import { Public } from './public.decorator';
import { RequestLogInterceptor } from './request-log.interceptor';
import { WebhooksService } from './webhooks.service';

type AuthenticatedRequest = Request & {
  user: { id: string; email: string; role: string };
};

type RawRequest = Request & {
  rawBody?: Buffer;
};

@Controller()
@UseGuards(JwtAuthGuard)
@UseInterceptors(RequestLogInterceptor)
export class WebhooksController {
  constructor(private readonly service: WebhooksService) {}

  @Public()
  @Get('public/health')
  health() {
    return { status: 'ok', service: 'webhooks' };
  }

  @Public()
  @Get('public/stats')
  stats() {
    return this.service.stats();
  }

  @Get('subscriptions')
  subscriptions() {
    return this.service.subscriptionsList();
  }

  @Post('subscriptions')
  subscribe(
    @Body() dto: CreateSubscriptionDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.subscribe(dto, request.user);
  }

  @Delete('subscriptions/:id')
  unsubscribe(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.service.unsubscribe(id, request.user.email);
  }

  @Post('dispatch')
  dispatch(@Body() dto: DispatchDto) {
    return this.service.dispatch(dto);
  }

  @Get('deliveries')
  deliveries(@Query() query: DeliveriesQuery) {
    return this.service.deliveries(query);
  }

  @Public()
  @Post('public/inbox/:subscriptionId')
  receiveInbox(
    @Param('subscriptionId', ParseObjectIdPipe) subscriptionId: string,
    @Headers('x-servicehub-signature') signature: string | undefined,
    @Req() request: RawRequest,
  ) {
    return this.service.receiveInbox(
      subscriptionId,
      signature,
      request.rawBody,
    );
  }

  @Get('inbox')
  inbox() {
    return this.service.inbox();
  }
}
