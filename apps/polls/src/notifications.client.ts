import { Injectable, Logger } from '@nestjs/common';

export type NewNotification = { recipientId: string; message: string; source: 'polls'; link?: string };

/**
 * Integration with a teammate's service: the Notifications Service (owner: MinaAtef13).
 * Contract: POST {NOTIFICATIONS_URL}/notifications
 *   headers: Authorization: Bearer <the user's token>, X-Caller-Service: polls
 *   body:    { recipientId, message, source: "polls", link }
 * Failure (down, timeout after 3 s, non-2xx) only logs a warning and returns false.
 */
@Injectable()
export class NotificationsClient {
  private readonly logger = new Logger(NotificationsClient.name);
  private readonly base = (process.env.NOTIFICATIONS_URL || 'http://localhost:3003').replace(/\/$/, '');

  async send(notification: NewNotification, authorization?: string): Promise<boolean> {
    try {
      const response = await fetch(`${this.base}/notifications`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'X-Caller-Service': 'polls',
          ...(authorization ? { Authorization: authorization } : {}),
        },
        body: JSON.stringify(notification),
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) {
        this.logger.warn(`Notifications Service answered ${response.status}: ${await response.text()}`);
        return false;
      }
      return true;
    } catch (error) {
      this.logger.warn(`Notifications Service unreachable, poll closed without a notice: ${(error as Error).message}`);
      return false;
    }
  }
}
