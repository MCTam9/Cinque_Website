import type { Variant } from '@/types';

/**
 * The Shop's sections — how the catalog is laid out and what the sidebar
 * lists: made-to-order pieces first, then pieces in stock. Sold-out pieces
 * sit in their own section after both (see ProductGrid).
 *
 * Like the material groups before it, a piece's section comes from its default
 * variant — the one its card shows — so the heading never contradicts the card.
 */
export const AVAILABILITY_GROUPS = [
  { value: 'made-to-order', label: 'Made to Order' },
  { value: 'in-stock', label: 'In Stock' },
] as const;

export type AvailabilityGroup = (typeof AVAILABILITY_GROUPS)[number]['value'];

export function availabilityGroupOf(v?: Pick<Variant, 'madeToOrder'>): AvailabilityGroup {
  return v?.madeToOrder ? 'made-to-order' : 'in-stock';
}
