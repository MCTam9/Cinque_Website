import { defineField, defineType } from 'sanity';

/**
 * Idempotency ledger for Stripe webhook events. The webhook creates one doc
 * per processed event so that Stripe retries do not double-process (e.g.
 * deduct inventory twice). Managed programmatically; hidden from the Studio's
 * create menu.
 *
 * The id is `stripeEvent.<Stripe event id>` (STRIPE_EVENT_ID_PREFIX). The dataset is public, and a run
 * of event types and timestamps reads as a sales log; the dot makes Sanity
 * serve these only with a token (as with orders, see order.ts). Keep the dot.
 * scripts/privatise-stripe-events.mjs moved the older, bare-id records.
 */
export const stripeEvent = defineType({
  name: 'stripeEvent',
  title: 'Stripe Event (Internal)',
  type: 'document',
  fields: [
    defineField({ name: 'type', title: 'Event Type', type: 'string', readOnly: true }),
    defineField({ name: 'processedAt', title: 'Processed At', type: 'datetime', readOnly: true }),
  ],
  preview: {
    select: { title: 'type', subtitle: 'processedAt' },
  },
});
