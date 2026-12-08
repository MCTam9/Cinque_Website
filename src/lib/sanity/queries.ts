import { groq } from 'next-sanity';

/**
 * GROQ queries for the storefront. Only public fields are projected —
 * internal `productionNotes` are intentionally excluded from public reads.
 */

/**
 * The fields every catalog card needs. Shared by the all-products query and the
 * per-category one so the two cannot drift apart — a card missing `customMaterial`
 * or `stone` in one listing but not the other is exactly the kind of bug that
 * only shows up on one route.
 */
const productCardProjection = `
    _id,
    title,
    "slug": slug.current,
    status,
    category,
    edition,
    "collection": collection->{ title, "slug": slug.current, dropNumber },
    "images": images[]{ alt, asset, crop, hotspot },
    cardSize,
    cardImage{ alt, asset, crop, hotspot },
    variants[]{
      _key, sku, metalType, customMaterial, size, priceGBP, stripePriceId,
      stockQuantity, allowBackorder, madeToOrder,
      stone
    }
`;

// Products the Shop lists: everything live, including sold-out pieces, which
// stay visible (marked [SOLD OUT]) rather than vanishing from the catalog.
// Draft and archived products are never listed.
const SHOP_STATUSES = `status in ["active", "sold_out"]`;

// The full catalog grid.
export const shopProductsQuery = groq`
  *[_type == "product" && ${SHOP_STATUSES}] | order(_createdAt desc) {
    ${productCardProjection}
  }
`;

/** Listed products in one category, A–Z — powers the /shop/<category> landing pages. */
export const productsByCategoryQuery = groq`
  *[_type == "product" && ${SHOP_STATUSES} && category == $category] | order(lower(title) asc) {
    ${productCardProjection}
  }
`;

// All drops, newest first (Shop grid cards).
export const collectionsQuery = groq`
  *[_type == "drop" && defined(slug.current)] | order(dropNumber desc) {
    _id, title, "slug": slug.current, dropNumber, releaseDate,
    heroImage{ alt, asset, crop, hotspot }
  }
`;

// One product by slug (detail page).
export const productBySlugQuery = groq`
  *[_type == "product" && slug.current == $slug][0] {
    _id,
    title,
    "slug": slug.current,
    status,
    category,
    edition,
    ringOccasions,
    offerEngraving,
    madeToOrderMessage,
    description,
    careInstructions,
    "images": images[]{ alt, asset, crop, hotspot },
    "collection": collection->{ title, "slug": slug.current, dropNumber },
    variants[]{
      _key, sku, metalType, customMaterial, size, priceGBP, stripePriceId,
      weightGrams, stockQuantity, lowStockThreshold, allowBackorder, madeToOrder,
      largeSizesUpTo, largeSizeSurchargeGBP, stone
    }
  }
`;

// All product slugs (for generateStaticParams).
export const productSlugsQuery = groq`
  *[_type == "product" && status == "active" && defined(slug.current)].slug.current
`;

// Single variant lookup used by the checkout route for price/stock integrity.
export const variantForCheckoutQuery = groq`
  *[_type == "product" && _id == $productId][0]{
    _id,
    title,
    status,
    category,
    offerEngraving,
    madeToOrderMessage,
    "variant": variants[_key == $variantKey][0]{
      _key, sku, priceGBP, stripeProductId, stripePriceId, stockQuantity, allowBackorder,
      madeToOrder, metalType, largeSizesUpTo, largeSizeSurchargeGBP
    }
  }
`;

// Shared projection for page-builder blocks (image assets + rich text).
const pageContentProjection = groq`
  content[]{
    ...,
    _type == "galleryBlock" => { ..., images[]{ alt, asset, crop, hotspot } },
    image{ alt, asset, crop, hotspot }
  }
`;

export const collectionBySlugQuery = groq`
  *[_type == "drop" && slug.current == $slug][0]{
    _id, title, "slug": slug.current, dropNumber, releaseDate,
    heroImage{ alt, asset, crop, hotspot },
    ${pageContentProjection}
  }
`;

export const collectionSlugsQuery = groq`
  *[_type == "drop" && defined(slug.current)].slug.current
`;

export const pressBySlugQuery = groq`
  *[_type == "press" && slug.current == $slug][0]{
    _id, title, subtitle, venue, publication, location, startDate, endDate, description,
    "images": images[]{ alt, asset, crop, hotspot }, externalUrl,
    ${pageContentProjection}
  }
`;

export const pressSlugsQuery = groq`
  *[_type == "press" && defined(slug.current)].slug.current
`;

export const pageBySlugQuery = groq`
  *[_type == "page" && slug.current == $slug && published == true][0]{
    _id, title, "slug": slug.current, seoDescription,
    ${pageContentProjection}
  }
`;

export const pageSlugsQuery = groq`
  *[_type == "page" && published == true && defined(slug.current)].slug.current
`;

export const pressQuery = groq`
  *[_type == "press"] | order(startDate desc) {
    _id, title, subtitle, "slug": slug.current, venue, publication, location, startDate, endDate, description,
    "images": images[]{ alt, asset, crop, hotspot }, externalUrl
  }
`;

// Home page PRESS cards: newest first, each carrying its own first uploaded
// image. A slug is required — every card links through to that entry's anchor
// on the Press page, and an entry with no images gets no card at all.
export const pressCardsQuery = groq`
  *[_type == "press" && defined(slug.current)] | order(startDate desc) {
    _id, title, "slug": slug.current,
    "cover": images[defined(asset)][0]{ alt, asset, crop, hotspot }
  }
`;

// All drops, newest first (Lookbook page + Home drop list).
export const lookbookDropsQuery = groq`
  *[_type == "drop" && defined(slug.current)] | order(dropNumber desc) {
    _id, title, dropNumber, "slug": slug.current, intro,
    heroImage{ alt, asset, crop, hotspot },
    "images": images[]{ alt, asset, crop, hotspot }
  }
`;

// The Home page singleton (tagline + per-section image galleries).
// Matched by _id, not just _type: the Studio edits the fixed `homePage`
// document (src/sanity/structure.ts), so a stray second homePage doc can never
// win the `[0]` pick.
export const homePageQuery = groq`
  *[_id == "homePage"][0]{
    tagline,
    "shopImages": shopImages[]{ alt, asset, crop, hotspot },
    "lookbookOrder": lookbookOrder[]._ref,
    lookbookSeen,
    "pressOrder": pressOrder[]._ref,
    pressSeen,
    "studioImages": studioImages[]{ alt, asset, crop, hotspot }
  }
`;

// The Studio page singleton (/studio). Matched by _id for the same reason as
// homePage above: the Studio edits one fixed document.
export const studioPageQuery = groq`
  *[_id == "studioPage"][0]{
    label,
    about,
    instagramUrl,
    portrait{ alt, asset, crop, hotspot },
    bandImage{ alt, asset, crop, hotspot },
    contactIntro,
    email,
    commissionNote,
    commissionChecklist,
    responseTime,
    address,
    bespokeImage{ alt, asset, crop, hotspot },
    "bespokeImages": bespokeImages[]{ alt, asset, crop, hotspot },
    bespokeIntro,
    bespokeProcessLabel,
    bespokeSteps[]{ number, title, body },
    bespokeClosing,
    seoDescription
  }
`;

// ── Sitemap ────────────────────────────────────────────────────────────────
// Slug + last edit time for every indexable document, so sitemap entries can
// carry a real `lastModified` instead of nothing. Kept separate from the
// existing *SlugsQuery exports, which return bare string arrays and are used
// by generateStaticParams.

export const productSitemapQuery = groq`
  *[_type == "product" && status == "active" && defined(slug.current)]{
    "slug": slug.current, "updatedAt": _updatedAt
  }
`;

export const collectionSitemapQuery = groq`
  *[_type == "drop" && defined(slug.current)]{
    "slug": slug.current, "updatedAt": _updatedAt
  }
`;

export const pressSitemapQuery = groq`
  *[_type == "press" && defined(slug.current)]{
    "slug": slug.current, "updatedAt": _updatedAt
  }
`;

export const pageSitemapQuery = groq`
  *[_type == "page" && published == true && defined(slug.current)]{
    "slug": slug.current, "updatedAt": _updatedAt
  }
`;

// Google Merchant Center product feed (/merchant-feed.xml): every listed
// product with what a listing needs — copy, images, occasions and variants.
// Sold-out pieces are included so Google takes them down as out of stock.
export const merchantFeedQuery = groq`
  *[_type == "product" && ${SHOP_STATUSES} && defined(slug.current)] | order(_createdAt desc) {
    _id,
    title,
    "slug": slug.current,
    status,
    category,
    edition,
    ringOccasions,
    offerEngraving,
    description,
    "images": images[]{ alt, asset, crop, hotspot },
    variants[]{
      _key, sku, metalType, customMaterial, size, priceGBP,
      stockQuantity, allowBackorder, madeToOrder, stone
    }
  }
`;
