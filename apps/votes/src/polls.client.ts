import { BadRequestException, Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';

export type PollView = { _id: string; question: string; status: 'open' | 'closed'; options: { id: string; text: string }[] };

/**
 * votes -> polls (both owned by Youssefff25).
 * Contract: GET {POLLS_URL}/polls/:id  -> 200 poll | 404 | 400
 * Forwards the caller's Authorization header, identifies itself with X-Caller-Service: votes
 * and gives up after 3 s, so votes never hangs when polls is down.
 */
@Injectable()
export class PollsClient {
  private readonly logger = new Logger(PollsClient.name);
  private readonly base = (process.env.POLLS_URL || 'http://localhost:3019').replace(/\/$/, '');

  async getPoll(pollId: string, authorization?: string): Promise<PollView> {
    let response: Response;
    try {
      response = await fetch(`${this.base}/polls/${encodeURIComponent(pollId)}`, {
        headers: { 'X-Caller-Service': 'votes', ...(authorization ? { Authorization: authorization } : {}) },
        signal: AbortSignal.timeout(3000),
      });
    } catch (error) {
      this.logger.warn(`Polls service unreachable: ${(error as Error).message}`);
      throw new ServiceUnavailableException('Polls service is unavailable, the vote could not be checked. Try again shortly.');
    }
    if (response.status === 404) throw new NotFoundException(`Poll ${pollId} not found`);
    if (response.status === 400) throw new BadRequestException(`Poll id ${pollId} is invalid`);
    if (!response.ok) {
      this.logger.warn(`Polls service answered ${response.status}`);
      throw new ServiceUnavailableException('Polls service could not validate the poll');
    }
    return (await response.json()) as PollView;
  }
}
