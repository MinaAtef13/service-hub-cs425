import { Injectable } from '@nestjs/common';
import { CheckoutDto } from './dto';

export type PaymentResult = { ok: boolean; label: string; reason?: string };

/** Published test numbers in Stripe's style. Every other card is refused: no real money can move. */
const TEST_CARDS: Record<string, string | null> = {
  '4242424242424242': null,
  '5555555555554444': null,
  '4000000000009995': 'Your card has insufficient funds',
  '4000000000000002': 'Your card was declined',
};

/** Stands in for a payment provider. It never contacts a bank, a card network or PayPal. */
@Injectable()
export class PaymentSandbox {
  charge(dto: CheckoutDto): PaymentResult {
    if (dto.method === 'paypal') {
      const declined = dto.paypalEmail!.startsWith('declined');
      return { ok: !declined, label: `PayPal sandbox (${dto.paypalEmail})`, reason: declined ? 'PayPal refused the payment' : undefined };
    }
    const card = dto.card!;
    const label = `card ending ${card.number.slice(-4)}`;
    const firstDayAfterExpiry = new Date(card.expYear, card.expMonth, 1);
    if (firstDayAfterExpiry.getTime() <= Date.now()) return { ok: false, label, reason: 'Your card has expired' };
    if (!(card.number in TEST_CARDS)) return { ok: false, label, reason: 'Only sandbox test cards are accepted' };
    const reason = TEST_CARDS[card.number];
    return { ok: reason === null, label, reason: reason ?? undefined };
  }
}
