import { Injectable } from '@nestjs/common';

type MeetingEvent = 'meeting.scheduled' | 'meeting.cancelled';

@Injectable()
export class IntegrationsClient {
  private readonly webhooksUrl =
    process.env.WEBHOOKS_URL || 'http://localhost:3018';
  private readonly notificationsUrl =
    process.env.NOTIFICATIONS_URL || 'http://localhost:3003';

  async dispatchMeetingEvent(
    event: MeetingEvent,
    payload: unknown,
    authorization?: string,
  ): Promise<void> {
    try {
      const response = await fetch(`${this.webhooksUrl}/webhooks/dispatch`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-caller-service': 'meetings',
          ...(authorization ? { authorization } : {}),
        },
        body: JSON.stringify({ event, payload }),
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) {
        throw new Error(`webhooks returned ${response.status}`);
      }
    } catch (error) {
      console.warn('Could not dispatch meeting event:', error);
    }
  }

  async notifyAttendees(
    attendees: string[],
    title: string,
    startsAt: Date,
    status: 'scheduled' | 'cancelled',
    authorization?: string,
  ): Promise<void> {
    await Promise.allSettled(
      attendees.map(async (recipientId) => {
        const response = await fetch(`${this.notificationsUrl}/notifications`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-caller-service': 'meetings',
            ...(authorization ? { authorization } : {}),
          },
          body: JSON.stringify({
            recipientId,
            message: `Meeting '${title}' on ${startsAt.toISOString()} (${status})`,
            source: 'meetings',
            link: '/meetings/live',
          }),
          signal: AbortSignal.timeout(3000),
        });
        if (!response.ok) {
          throw new Error(`notifications returned ${response.status}`);
        }
      }),
    ).then((results) => {
      results.forEach((result) => {
        if (result.status === 'rejected') {
          console.warn('Could not send meeting notification:', result.reason);
        }
      });
    });
  }
}
