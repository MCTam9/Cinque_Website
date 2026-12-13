/**
 * Id prefix for the webhook's stripeEvent ledger. The dot makes Sanity serve
 * these records only with a token; see the stripeEvent schema for why.
 */
export const STRIPE_EVENT_ID_PREFIX = 'stripeEvent.';
