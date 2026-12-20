/**
 * Shared application types. These mirror the Sanity schemas closely enough to
 * type the storefront and API boundary. (For fully generated types, add
 * `sanity typegen` later — this hand-written set keeps the scaffold moving.)
 */

import type { AvailabilityGroup } from '@/lib/shop/availability';
import type { MaterialGroup } from '@/lib/shop/materials';

export type MetalType =
  /** 9ct_gold, 14ct_gold and 18ct_gold are yellow gold. */
  | '9ct_gold'
  | '9ct_rose_gold'
  | '9ct_white_gold'
  | '14ct_gold'
  | '14ct_rose_gold'
  | '14ct_white_gold'
  | '18ct_gold'
  | '18ct_rose_gold'
  | '18ct_white_gold'
  | 'sterling_silver'
  | 'platinum'
  | 'gold_vermeil'
  | 'brass'
  /** More than one of the listed metals, ticked in `metals`. */
  | 'mixed'
  /** Not one of the listed metals — the material is typed in `customMaterial`. */
  | 'custom';

export interface StoneSpec {
  stoneType?: string;
  carat?: number;
  dimensionsMm?: { length?: number; width?: number; depth?: number };
  cut?: string;
  settingType?: string;
  count?: number;
}

export interface Variant {
  _key: string;
  sku: string;
  metalType: MetalType;
  /** The metals of a 'mixed' variant, e.g. ['9ct_gold', 'sterling_silver']. */
  metals?: MetalType[];
  /** The Material text when `metalType` is 'custom' (anything the list can't name). */
  customMaterial?: string;
  size?: string;
  stone?: StoneSpec;
  priceGBP: number; // pence
  stripePriceId?: string;
  weightGrams?: number;
  stockQuantity: number;
  lowStockThreshold?: number;
  allowBackorder?: boolean;
  /** Sold regardless of stock; the customer enters their own size. */
  madeToOrder?: boolean;
  /** Made-to-order gold rings: the largest size above UK T on offer, and its surcharge (pence). */
  largeSizesUpTo?: string;
  largeSizeSurchargeGBP?: number;
}

export type ProductCategory = 'rings' | 'earrings' | 'necklaces' | 'objects';

export interface SanityImageRef {
  alt?: string;
  asset?: unknown;
  /** Set in the Studio's crop tool; urlFor applies both when present. */
  crop?: unknown;
  hotspot?: unknown;
}

export interface CollectionRef {
  title?: string;
  slug?: string;
  dropNumber?: string;
}

/** A Lookbook drop (editorial imagery + copy shown at /lookbook). */
export interface LookbookDrop {
  _id: string;
  title: string;
  dropNumber?: string;
  slug: string;
  intro?: unknown; // Portable Text
  heroImage?: SanityImageRef;
  images?: SanityImageRef[];
}

/** A press entry reduced to what the Home page PRESS card needs. */
export interface PressCard {
  _id: string;
  title: string;
  slug: string;
  cover?: SanityImageRef;
}

/**
 * The Home page singleton (tagline + per-section image galleries). LOOKBOOK and
 * PRESS only hold ordering — their cards come from the drops and press entries.
 */
export interface HomePageDoc {
  tagline?: string;
  shopImages?: SanityImageRef[];
  /** Drop ids in the order LOOKBOOK shows them; title and image come from the drop. */
  lookbookOrder?: string[];
  /** Every drop id the Studio has already offered in that list (see SyncedOrderInput). */
  lookbookSeen?: string[];
  /** Press entry ids in the order PRESS shows them; title and image come from the entry. */
  pressOrder?: string[];
  pressSeen?: string[];
  studioImages?: SanityImageRef[];
}

/**
 * The Studio page singleton (/studio). Every field is optional — the page
 * falls back to its built-in copy and imagery for anything left blank.
 */
export interface StudioPageDoc {
  label?: string;
  about?: unknown; // Portable Text
  instagramUrl?: string;
  portrait?: SanityImageRef;
  bandImage?: SanityImageRef;
  /** Intro, email, response time and address beside the form, as one rich text. */
  contactDetails?: unknown[]; // Portable Text
  contactIntro?: string;
  email?: string;
  commissionNote?: string;
  commissionChecklist?: string[];
  contactFields?: Array<{ label?: string; example?: string }>;
  responseTime?: string;
  thankYouMessage?: string;
  address?: string;
  bespokeImage?: SanityImageRef;
  bespokeImages?: SanityImageRef[];
  /** Intro, process heading, numbered steps and closing line, as one rich text. */
  bespokeCopy?: unknown[]; // Portable Text
  seoDescription?: string;
}

/** How many grid columns a Shop card spans (Studio: Card size). */
export type CardSize = 1 | 2 | 3;

/** Rings only: what a ring can be bought as, for search and the PDP. */
export type RingOccasion = 'engagement' | 'wedding';

export interface Product {
  _id: string;
  title: string;
  slug: string;
  status: 'draft' | 'active' | 'sold_out' | 'archived';
  category?: ProductCategory;
  edition?: string;
  collection?: CollectionRef;
  images?: SanityImageRef[];
  variants: Variant[];
  cardSize?: CardSize;
  /** Optional landscape shot for a wide card; falls back to images[0]. */
  cardImage?: SanityImageRef;
}

/** Flat, presentation-ready data for a product card (computed server-side). */
export interface ProductCardData {
  productId: string;
  slug: string;
  title: string;
  imageUrl?: string;
  imageAlt: string;
  priceGBP: number; // pence — the default variant's price
  /** Every material the piece comes in, e.g. "9ct Gold / 14ct Gold". */
  material?: string;
  drop?: string; // e.g. "01_Metal_Veil"
  edition?: string;
  size?: string;
  variantKey?: string;
  sku?: string;
  inStock: boolean;
  /** Its default variant's metal group; orders cards within a Shop section. */
  materialGroup: MaterialGroup;
  /** Which Shop section the card sits in (from its default variant). */
  availabilityGroup: AvailabilityGroup;
  /** Columns spanned on desktop; mobile caps it at 2. */
  cardSize: CardSize;
  /** Wide cards only: an uncropped-aspect image and its focal point as CSS object-position. */
  wideImageUrl?: string;
  wideImagePosition?: string;
  wideImageAlt?: string;
}

/** A line in the client-side cart (Zustand). */
export interface CartLine {
  productId: string;
  variantKey: string;
  sku: string;
  title: string;
  unitPriceGBP: number; // pence, display-only; re-validated server-side
  quantity: number;
  imageUrl?: string;
  /** Made-to-order lines only: the size the customer typed. */
  madeToOrder?: boolean;
  customSize?: string;
  /** Made-to-order rings only: engraving text and its price per piece (pence, display-only). */
  engraving?: string;
  engravingGBP?: number;
  /** Made-to-order rings in a larger size (UK U–Z): its surcharge per piece (pence, display-only). */
  largeSizeGBP?: number;
  /** Made-to-order rings only: changes already agreed with the studio. */
  notes?: string;
  /** Allow Backorder on and none left when added: made to order like madeToOrder. */
  backorder?: boolean;
  /** Made-to-order and backordered lines: the lead-time line shown when added. */
  leadTime?: string;
}

/** Payload the client posts to POST /api/checkout. */
export interface CheckoutRequestLine {
  productId: string;
  variantKey: string;
  quantity: number;
  customSize?: string;
  engraving?: string;
  notes?: string;
}

/** Compact per-line data stashed in Stripe session metadata for fulfillment. */
export interface FulfillmentLine {
  p: string; // productId
  v: string; // variantKey
  q: number; // quantity
  s?: string; // custom size, made-to-order lines only
  e?: string; // engraving, made-to-order rings only (notes travel in metadata `n<index>`)
  x?: number; // larger-size surcharge charged per piece (pence), made-to-order rings only
  b?: 1; // backordered: Allow Backorder on and not enough in stock at checkout
}
