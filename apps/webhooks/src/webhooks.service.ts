import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'crypto';
import { Model } from 'mongoose';
import {
  CreateSubscriptionDto,
  DeliveriesQuery,
  DispatchDto,
} from './dto';
import {
  Delivery,
  DeliveryDocument,
  Inbox,
  InboxDocument,
  Subscription,
  SubscriptionDocument,
} from './webhook.schema';

type AuthenticatedUser = {
  id: string;
  email: string;
  role: string;
};

type DeliveryResult = {
  subscriptionId: string;
  attempt: number;
  statusCode: number | null;
  ok: boolean;
  error: string | null;
};

@Injectable()
export class WebhooksService {
  constructor(
    @InjectModel(Subscription.name)
    private readonly subscriptions: Model<SubscriptionDocument>,
    @InjectModel(Delivery.name)
    private readonly deliveriesModel: Model<DeliveryDocument>,
    @InjectModel(Inbox.name)
    private readonly inboxModel: Model<InboxDocument>,
  ) {}

  async subscribe(dto: CreateSubscriptionDto, user: AuthenticatedUser) {
    const subscription = await this.subscriptions.create({
      ...dto,
      secret: randomBytes(32).toString('hex'),
      active: true,
      createdBy: user.email,
    });

    if (dto.url.endsWith('/public/inbox/pending')) {
      const base = process.env.WEBHOOKS_PUBLIC_URL || process.env.WEBHOOKS_URL || 'http://localhost:3018';
      const url = `${base}/webhooks/public/inbox/${subscription._id}`;
      await this.subscriptions.findByIdAndUpdate(
        subscription._id,
        { url },
        { new: true },
      );
    }

    const saved = await this.subscriptions.findById(subscription._id).exec();
    if (!saved) throw new NotFoundException('Subscription not found');
    return saved.toObject();
  }

  subscriptionsList() {
    return this.subscriptions
      .find({ active: true })
      .select('-secret')
      .sort({ createdAt: -1 })
      .exec();
  }

  async unsubscribe(id: string, userEmail: string) {
    const subscription = await this.subscriptions.findById(id).exec();
    if (!subscription) throw new NotFoundException('Subscription not found');
    if (subscription.createdBy !== userEmail) throw new ForbiddenException('Only the creator can delete this webhook');
    await subscription.deleteOne();
    return { deleted: true };
  }

  async dispatch(dto: DispatchDto) {
    const subscriptions = await this.subscriptions
      .find({ active: true, events: dto.event })
      .exec();
    const eventId = randomUUID();
    const occurredAt = new Date().toISOString();
    const body = JSON.stringify({
      id: eventId,
      event: dto.event,
      occurredAt,
      payload: dto.payload,
    });

    const results = await Promise.all(
      subscriptions.map((subscription) =>
        this.deliver(subscription, dto.event, eventId, body),
      ),
    );
    return {
      eventId,
      delivered: results.length,
      results,
    };
  }

  async deliveries(query: DeliveriesQuery) {
    return this.deliveriesModel
      .find()
      .sort({ createdAt: -1 })
      .limit(query.limit ?? 50)
      .exec();
  }

  async receiveInbox(
    subscriptionId: string,
    signature: string | undefined,
    rawBody: Buffer | undefined,
  ) {
    if (!rawBody || !signature) {
      throw new UnauthorizedException('Signature required');
    }

    const subscription = await this.subscriptions
      .findOne({ _id: subscriptionId, active: true })
      .exec();
    if (!subscription) {
      throw new UnauthorizedException('Invalid subscription');
    }

    const expected =
      'sha256=' +
      createHmac('sha256', subscription.secret)
        .update(rawBody)
        .digest('hex');
    const supplied = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expected);
    if (
      supplied.length !== expectedBuffer.length ||
      !timingSafeEqual(supplied, expectedBuffer)
    ) {
      throw new UnauthorizedException('Invalid signature');
    }

    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(rawBody.toString('utf8')) as Record<string, unknown>;
    } catch {
      throw new BadRequestException('Invalid JSON body');
    }

    const event =
      typeof payload.event === 'string' ? payload.event : 'unknown';
    await this.inboxModel.create({
      subscriptionId,
      event,
      payload,
      signatureValid: true,
      receivedAt: new Date(),
    });
    return { status: 'ok', event };
  }

  inbox() {
    return this.inboxModel.find().sort({ receivedAt: -1 }).limit(100).exec();
  }

  async stats() {
    const [subscriptions, deliveries, inbox] = await Promise.all([
      this.subscriptions.countDocuments({ active: true }),
      this.deliveriesModel.countDocuments(),
      this.inboxModel.countDocuments(),
    ]);
    return {
      subscriptions,
      deliveries,
      inbox,
      generatedAt: new Date().toISOString(),
    };
  }

  private async deliver(
    subscription: SubscriptionDocument,
    event: string,
    eventId: string,
    body: string,
  ): Promise<DeliveryResult> {
    const signature =
      'sha256=' + createHmac('sha256', subscription.secret).update(body).digest('hex');
    let lastResult: DeliveryResult = {
      subscriptionId: subscription._id.toString(),
      attempt: 3,
      statusCode: null,
      ok: false,
      error: 'Delivery failed',
    };

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        const response = await fetch(subscription.url, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-servicehub-event': event,
            'x-servicehub-signature': signature,
          },
          body,
          signal: AbortSignal.timeout(5000),
        });
        lastResult = {
          subscriptionId: subscription._id.toString(),
          attempt,
          statusCode: response.status,
          ok: response.ok,
          error: response.ok ? null : `HTTP ${response.status}`,
        };
      } catch (error) {
        lastResult = {
          subscriptionId: subscription._id.toString(),
          attempt,
          statusCode: null,
          ok: false,
          error: error instanceof Error ? error.message : 'Request failed',
        };
      }

      await this.deliveriesModel.create({
        subscriptionId: subscription._id.toString(),
        event,
        eventId,
        attempt,
        statusCode: lastResult.statusCode,
        ok: lastResult.ok,
        error: lastResult.error,
      });

      if (lastResult.ok) return lastResult;
      if (attempt < 3) {
        await new Promise((resolve) =>
          setTimeout(resolve, attempt === 1 ? 1000 : 3000),
        );
      }
    }

    return lastResult;
  }
}
