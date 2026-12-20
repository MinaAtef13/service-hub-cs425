import { Injectable, Logger } from '@nestjs/common';

export interface OnlineUser {
  email: string;
  lastSeen: string;
}

/**
 * chat -> presence (both are thelinkedlist111's services).
 * Contract: GET {PRESENCE_URL}/presence/online -> 200 [{ email, lastSeen }]
 * Returns null when presence is down, so /chat/channels/:id/online degrades instead of failing.
 */
@Injectable()
export class PresenceClient {
  private readonly logger = new Logger(PresenceClient.name);
  private readonly base = (process.env.PRESENCE_URL || 'http://localhost:3014').replace(/\/$/, '').replace(/\/presence$/, '');

  async online(authorization?: string): Promise<OnlineUser[] | null> {
    try {
      const response = await fetch(`${this.base}/presence/online`, {
        headers: { ...(authorization ? { authorization } : {}), 'X-Caller-Service': 'chat' },
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) {
        this.logger.warn(`Presence Service answered ${response.status}`);
        return null;
      }
      return (await response.json()) as OnlineUser[];
    } catch (error) {
      this.logger.warn(`Presence Service unreachable: ${(error as Error).message}`);
      return null;
    }
  }
}
