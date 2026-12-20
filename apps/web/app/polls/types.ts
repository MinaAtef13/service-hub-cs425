/** Shapes returned by the polls and votes services (through the gateway). */
export type PollOption = { id: string; text: string };

export type Poll = {
  _id: string;
  question: string;
  options: PollOption[];
  createdBy: string;
  projectId: string | null;
  status: 'open' | 'closed';
  closedAt: string | null;
  createdAt: string;
};

export type PublicPoll = Pick<Poll, '_id' | 'question' | 'options' | 'createdAt'>;

export type PollResults = { pollId: string; totals: Record<string, number>; totalVotes: number };

export type Ballot = { _id: string; pollId: string; optionId: string; voterId: string; createdAt: string };

export type PollStats = { total: number; open: number; closed: number; generatedAt: string };

export type VoteStats = { totalBallots: number; pollsWithVotes: number; distinctVoters: number; generatedAt: string };

export type CloseResult = {
  poll: Poll;
  results: PollResults | null;
  winner: { optionIds: string[]; text: string; votes: number };
  notified: boolean;
};
