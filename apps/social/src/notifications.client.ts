import { Injectable, Logger } from '@nestjs/common';

/** social -> notifications. A notification problem is logged and never fails the user's request. */
@Injectable()
export class NotificationsClient {
  private readonly logger = new Logger(NotificationsClient.name);
  private readonly base = (process.env.NOTIFICATIONS_URL || 'http://localhost:3003').replace(/\/$/, '').replace(/\/notifications$/, '');

  async notify(recipientId: string, message: string, link: string, authorization?: string) {
    try {
      const response = await fetch(`${this.base}/notifications`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'X-Caller-Service': 'social', ...(authorization ? { authorization } : {}) },
        body: JSON.stringify({ recipientId, message: message.slice(0, 300), source: 'social', link }),
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) this.logger.warn(`Notifications Service answered ${response.status}`);
    } catch (error) {
      this.logger.warn(`Notifications Service unreachable: ${(error as Error).message}`);
    }
  }
}
