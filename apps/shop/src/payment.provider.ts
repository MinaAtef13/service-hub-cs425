import { CheckoutDto } from './dto';

export type PaymentOutcome = 'succeeded' | 'pending' | 'failed' | 'cancelled' | 'timeout';
export type PaymentResult = { outcome: PaymentOutcome; label: string; reason?: string };

/**
 * What the shop needs from a payment provider. PaymentSandbox is the only implementation.
 * A real one, for example Stripe, implements this class, reads its keys from environment
 * variables and is chosen with PAYMENT_PROVIDER in app.module.ts.
 */
export abstract class PaymentProvider {
  abstract readonly name: string;
  /** `reference` is our own name of the payment. A real provider also uses it to refuse a second charge. */
  abstract charge(dto: CheckoutDto, reference: string): Promise<PaymentResult>;
  /** Asks the provider for the final state of a pending payment. */
  abstract verify(reference: string): Promise<'succeeded' | 'pending' | 'failed'>;
  abstract refund(reference: string): Promise<void>;
}
