import { Injectable } from '@nestjs/common';
import { CheckoutDto } from './dto';
import { PaymentOutcome, PaymentProvider, PaymentResult } from './payment.provider';

type Simulated = { outcome: PaymentOutcome; reason?: string };
const TIMEOUT: Simulated = { outcome: 'timeout', reason: 'The payment provider did not answer in time. You were not charged' };
const CANCELLED: Simulated = { outcome: 'cancelled', reason: 'The payment was cancelled' };

/** Published test numbers in Stripe's style. Every other card is refused: no real money can move. */
const TEST_CARDS: Record<string, Simulated> = {
  '4242424242424242': { outcome: 'succeeded' },
  '5555555555554444': { outcome: 'succeeded' },
  '4000000000009995': { outcome: 'failed', reason: 'Your card has insufficient funds' },
  '4000000000000002': { outcome: 'failed', reason: 'Your card was declined' },
  '4000000000003220': { outcome: 'pending' },
  '4000000000005126': CANCELLED,
  '4000000000000119': TIMEOUT,
};
/** The start of the PayPal address chooses the result. */
const PAYPAL: [string, Simulated][] = [
  ['declined', { outcome: 'failed', reason: 'PayPal refused the payment' }], ['pending', { outcome: 'pending' }], ['cancelled', CANCELLED], ['timeout', TIMEOUT],
];

/** Stands in for a payment provider. It never contacts a bank, a card network or PayPal. */
@Injectable()
export class PaymentSandbox extends PaymentProvider {
  readonly name = 'sandbox';

  async charge(dto: CheckoutDto): Promise<PaymentResult> {
    if (dto.method === 'paypal') {
      const simulated = PAYPAL.find(([start]) => dto.paypalEmail!.startsWith(start))?.[1] ?? { outcome: 'succeeded' as const };
      return { ...simulated, label: `PayPal sandbox (${dto.paypalEmail})` };
    }
    const card = dto.card!;
    const label = `card ending ${card.number.slice(-4)}`;
    const firstDayAfterExpiry = new Date(card.expYear, card.expMonth, 1);
    if (firstDayAfterExpiry.getTime() <= Date.now()) return { outcome: 'failed', label, reason: 'Your card has expired' };
    if (!Object.hasOwn(TEST_CARDS, card.number)) return { outcome: 'failed', label, reason: 'Only sandbox test cards are accepted' };
    return { ...TEST_CARDS[card.number], label };
  }

  /** In the sandbox every pending payment succeeds as soon as somebody asks for its state. */
  async verify() { return 'succeeded' as const; }
  async refund() { /* nothing to pay back: no money moved */ }
}
