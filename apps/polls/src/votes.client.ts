import { Injectable, Logger } from '@nestjs/common';

export type PollResults = { pollId: string; totals: Record<string, number>; totalVotes: number };

/**
 * polls -> votes (both owned by Youssefff25).
 * Contract: GET {VOTES_URL}/votes/results/:pollId -> 200 { pollId, totals: { [optionId]: count }, totalVotes }
 * Returns null when votes is down or slow (3 s timeout), so closing a poll never fails because of it.
 */
@Injectable()
export class VotesClient {
  private readonly logger = new Logger(VotesClient.name);
  private readonly base = (process.env.VOTES_URL || 'http://localhost:3020').replace(/\/$/, '');

  async results(pollId: string, authorization?: string): Promise<PollResults | null> {
    try {
      const response = await fetch(`${this.base}/votes/results/${encodeURIComponent(pollId)}`, {
        headers: { 'X-Caller-Service': 'polls', ...(authorization ? { Authorization: authorization } : {}) },
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) {
        this.logger.warn(`Votes service answered ${response.status} for poll ${pollId}`);
        return null;
      }
      return (await response.json()) as PollResults;
    } catch (error) {
      this.logger.warn(`Votes service unreachable: ${(error as Error).message}`);
      return null;
    }
  }
}
