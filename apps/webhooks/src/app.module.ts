import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RequestLogInterceptor } from './request-log.interceptor';
import {
  Delivery,
  DeliverySchema,
  Inbox,
  InboxSchema,
  Subscription,
  SubscriptionSchema,
} from './webhook.schema';
import { WebhooksController } from './webhooks.controller';
import { WebhooksService } from './webhooks.service';

@Module({
  imports: [
    MongooseModule.forRoot(
      process.env.WEBHOOKS_DATABASE_URL ||
        'mongodb://localhost:27017/webhooks',
    ),
    MongooseModule.forFeature([
      { name: Subscription.name, schema: SubscriptionSchema },
      { name: Delivery.name, schema: DeliverySchema },
      { name: Inbox.name, schema: InboxSchema },
    ]),
  ],
  controllers: [WebhooksController],
  providers: [
    WebhooksService,
    JwtAuthGuard,
    RequestLogInterceptor,
  ],
})
export class AppModule {}
