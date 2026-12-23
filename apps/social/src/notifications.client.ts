import { Injectable, Logger } from '@nestjs/common';

/** social -> notifications. A notification problem is logged and never fails the user's request. */
@Injectable()
export class NotificationsClient {
  private readonly logger = new Logger(NotificationsClient.name);
  private readonly base = (process.env.NOTIFICATIONS_URL || 'http://localhost:3003').replace(/\/$/, '').replace(/\/notifications$/, '');

  /** One notification for every user. The Notifications Service checks that the token belongs to staff. */
  broadcast(message: string, link: string, authorization?: string) {
    return this.post('/broadcast', { message: message.slice(0, 300), link }, authorization);
  }

  notify(recipientId: string, message: string, link: string, authorization?: string) {
    return this.post('', { recipientId, message: message.slice(0, 300), source: 'social', link }, authorization);
  }

  private async post(path: string, body: object, authorization?: string) {
    try {
      const response = await fetch(`${this.base}/notifications${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'X-Caller-Service': 'social', ...(authorization ? { authorization } : {}) },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) this.logger.warn(`Notifications Service answered ${response.status}`);
    } catch (error) {
      this.logger.warn(`Notifications Service unreachable: ${(error as Error).message}`);
    }
  }
}
