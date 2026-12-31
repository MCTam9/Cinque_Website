import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sanityFetch } from '@/lib/sanity/fetch';
import { sanityClient } from '@/lib/sanity/client';
import { productBySlugQuery, productSlugsQuery } from '@/lib/sanity/queries';
import { urlFor } from '@/lib/sanity/image';
import {
  materialLabel,
  materialsSummary,
  formatLabel,
  variantDetail,
  stockLeft,
  variantIsAvailable,
} from '@/lib/products';
import ShopLayout from '@/components/ShopLayout';
import JsonLd from '@/components/JsonLd';
import { PortableText } from '@/components/PortableText';
import { H2, P1 } from '@/components/typography';
import {
  absoluteUrl,
  breadcrumbJsonLd,
  productSeoDescription,
  productSeoTitle,
  RETURN_POLICY,
  ringOccasionLabels,
  shippingDetailsJsonLd,
} from '@/lib/seo';
import { categoryBy, isReservedShopSlug } from '@/lib/shop/categories';
import { isPureSilver, stoneLabel } from '@/lib/shop/materials';
import { backorderLine, isBackorder, madeToOrderLine } from '@/lib/shop/madeToOrder';
import {
  EU_PAUSE_NOTICE,
  INTERNATIONAL_DUTIES_NOTE,
  INTERNATIONAL_TRANSIT,
  deliveryEstimate,
  SHIPPING_RATES,
  TRACKING_NOTE,
  UK_TRANSIT,
  formatPence,
} from '@/lib/shop/shipping';
import { RETURNS_SHORT_IN_STOCK, RETURNS_SHORT_MADE_TO_ORDER } from '@/lib/returns';
import ProductPurchase, {
  SpecList,
  type PurchaseVariant,
  type Spec,
} from '@/components/ProductPurchase';
import ProductGallery from '@/components/ProductGallery';
import BoldText from '@/components/BoldText';
import Disclosure from '@/components/Disclosure';
import RingSizeChart from '@/components/RingSizeChart';
import RingSizeGuide from '@/components/RingSizeGuide';
import { getRingSizeGuide } from '@/lib/sanity/ringSizeGuide';
import { chartLargeSizes, largeSizesOf } from '@/lib/shop/ringSizes';
import type { PortableTextBlock } from '@portabletext/types';
import type { CollectionRef, ProductCategory, RingOccasion, SanityImageRef, Variant } from '@/types';
import { getSectionVisibility } from '@/lib/sanity/siteSettings';

// Previously `force-dynamic`, because JsonLd read the CSP nonce via
// next/headers() and that dynamic API conflicted with generateStaticParams
// (DYNAMIC_SERVER_USAGE, 500s on Vercel). JsonLd no longer reads headers at
// all — see the note in that component — so this route can prerender again.
export const revalidate = 60;

interface PDPProduct {
  _id: string;
  title: string;
  slug: string;
  status: string;
  category?: ProductCategory;
  edition?: string;
  ringOccasions?: RingOccasion[];
  offerEngraving?: boolean;
  /** Replaces "Ships in 8–12 weeks" for made-to-order and backordered sizes. */
  madeToOrderMessage?: string;
  description?: PortableTextBlock[];
  careInstructions?: string;
  images?: SanityImageRef[];
  collection?: CollectionRef;
  variants: Variant[];
}

async function getProduct(slug: string): Promise<PDPProduct | null> {
  return sanityFetch<PDPProduct | null>({
    label: `product:${slug}`,
    query: productBySlugQuery,
    params: { slug },
    fallback: null,
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return { title: 'Product' };

  const first = product.images?.[0];
  // 1200x630 is the card size social platforms actually crop to; the previous
  // 1200x1200 square was letterboxed everywhere.
  const ogImage = first?.asset
    ? urlFor(first as never).width(1200).height(630).fit('crop').url()
    : undefined;
  const title = productSeoTitle(product);
  const description = productSeoDescription(product);
  const canonical = `/shop/${product.slug}`;

  return {
    title,
    description,
    alternates: { canonical },
    // Products that are not live are still routable by slug. Keep them out of
    // the index rather than letting unfinished pages accumulate.
    ...(product.status === 'active' ? {} : { robots: { index: false, follow: false } }),
    openGraph: {
      title,
      description,
      url: absoluteUrl(canonical),
      type: 'website',
      ...(ogImage ? { images: [{ url: ogImage, width: 1200, height: 630 }] } : {}),
    },
    // Without this Twitter/X falls back to no image at all.
    ...(ogImage ? { twitter: { card: 'summary_large_image', images: [ogImage] } } : {}),
  };
}

/**
 * Prerender the catalog. Mirrors the press/[slug] pattern: a Sanity outage at
 * build time degrades to on-demand rendering rather than failing the build.
 * Reserved slugs are filtered out — a category route of the same name would
 * win, so emitting one here would produce a static file that shadows it.
 */
export async function generateStaticParams() {
  try {
    const slugs = await sanityClient.fetch<string[]>(productSlugsQuery);
    return slugs.filter((s) => !isReservedShopSlug(s)).map((slug) => ({ slug }));
  } catch (err) {
    console.error('[sanity] productSlugs failed — no product pages prerendered', err);
    return [];
  }
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [product, shown, ringGuide] = await Promise.all([
    getProduct(slug),
    getSectionVisibility(),
    getRingSizeGuide(),
  ]);
  if (!product) notFound();
  // Category routes (/shop/rings) are literal segments and win over this one,
  // so a product with such a slug is unreachable; 404 rather than half-render.
  if (isReservedShopSlug(slug)) notFound();
  // `status` is an ordinary field, not a Sanity draft, so `perspective:
  // 'published'` does not hide unfinished products. Without this a draft or
  // archived piece renders a complete, crawlable page.
  if (product.status === 'draft' || product.status === 'archived') notFound();

  const images = (product.images ?? []).filter((i) => i.asset);
  const imageUrls = images.map((img) => ({
    url: urlFor(img as never).width(900).height(1200).fit('crop').url(),
    thumb: urlFor(img as never).width(300).height(400).fit('crop').url(),
    alt: img.alt || product.title,
  }));
  const thumbUrl = images[0]?.asset ? urlFor(images[0] as never).width(200).url() : undefined;

  const purchaseVariants: PurchaseVariant[] = (product.variants ?? []).map((v) => ({
    key: v._key,
    sku: v.sku,
    material: materialLabel(v),
    stone: stoneLabel(v.stone?.stoneType),
    size: v.madeToOrder ? undefined : v.size || undefined,
    detail: variantDetail(v, product.variants),
    largeSizes: largeSizesOf(product.category, v),
    label:
      [materialLabel(v), v.madeToOrder ? 'made to order in your size' : v.size]
        .filter(Boolean)
        .join(', ') || v.sku,
    priceGBP: v.priceGBP,
    // Status "Sold Out" wins over stock, as at checkout (which sells Active only).
    inStock: product.status === 'active' && variantIsAvailable(v),
    stockLeft: product.status === 'active' ? stockLeft(v) : undefined,
    madeToOrder: Boolean(v.madeToOrder),
    ...(v.madeToOrder
      ? { leadTime: madeToOrderLine(product.madeToOrderMessage) }
      : isBackorder(v)
        ? { backorder: true, leadTime: backorderLine(product.madeToOrderMessage) }
        : {}),
  }));

  const drop =
    product.collection?.title &&
    (product.collection.dropNumber
      ? `${String(product.collection.dropNumber).padStart(2, '0')}/${product.collection.title}`
      : product.collection.title);
  const material = materialsSummary(product.variants);
  // Which returns terms to summarise in the Shipping & Returns panel.
  const hasMadeToOrder = (product.variants ?? []).some((v) => v.madeToOrder);
  const hasInStock = (product.variants ?? []).some((v) => !v.madeToOrder);
  // Pure silver can't go to the EU yet; gold and mixed pieces can.
  const hasSilverVariant = (product.variants ?? []).some(isPureSilver);
  // The spec rows; Material and Size follow them as the purchase panel's choices.
  const specs: Spec[] = [
    ...(drop
      ? [
          {
            label: 'Drop',
            value: product.collection?.slug && shown.lookbook ? (
              <Link
                href={`/lookbook?drop=${product.collection.slug}`}
                className="underline underline-offset-4 hover:text-redcurrent"
              >
                {drop}
              </Link>
            ) : (
              drop
            ),
          },
        ]
      : []),
    ...(product.edition ? [{ label: 'Edition', value: product.edition }] : []),
  ];
  // Rings tagged in the Studio as engagement rings / wedding bands.
  const occasions = ringOccasionLabels(product).map((o) => o.toLowerCase());
  const minPrice = product.variants?.length
    ? Math.min(...product.variants.map((v) => v.priceGBP))
    : 0;
  const maxPrice = product.variants?.length
    ? Math.max(...product.variants.map((v) => v.priceGBP))
    : 0;

  return (
    <ShopLayout
      active={product.category ?? 'all'}
      filterable
      titleHref="/shop"
      titleAs="p"
      announcementPage="product"
    >
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          '@id': absoluteUrl(`/shop/${product.slug}`),
          url: absoluteUrl(`/shop/${product.slug}`),
          name: formatLabel(product.title),
          image: imageUrls.map((i) => i.url),
          // Real editorial copy where it exists, not the old fixed template
          // that made every product in the catalog identical.
          description: productSeoDescription(product),
          brand: { '@type': 'Brand', name: 'Cinque' },
          ...(occasions.length ? { keywords: occasions.join(', ') } : {}),
          ...(material ? { material } : {}),
          ...(product.category ? { category: categoryBy(product.category).label } : {}),
          // One Offer per variant: each SKU has its own price and stock, which
          // a single aggregate Offer hid entirely.
          offers: {
            '@type': 'AggregateOffer',
            priceCurrency: 'GBP',
            lowPrice: (minPrice / 100).toFixed(2),
            highPrice: (maxPrice / 100).toFixed(2),
            offerCount: purchaseVariants.length,
            offers: purchaseVariants.map((v) => ({
              '@type': 'Offer',
              sku: v.sku,
              name: v.label,
              priceCurrency: 'GBP',
              price: (v.priceGBP / 100).toFixed(2),
              availability: v.madeToOrder
                ? 'https://schema.org/MadeToOrder'
                : v.inStock
                  ? 'https://schema.org/InStock'
                  : 'https://schema.org/OutOfStock',
              itemCondition: 'https://schema.org/NewCondition',
              url: absoluteUrl(`/shop/${product.slug}`),
              // Mirrors the published terms at /shipping. Keep the two in step:
              // Google treats a mismatch as a merchant listing violation.
              // Made-to-order pieces are made to the buyer's size and can't be
              // returned unless faulty — /shipping says so, and this must match.
              hasMerchantReturnPolicy: v.madeToOrder
                ? {
                    '@type': 'MerchantReturnPolicy',
                    applicableCountry: RETURN_POLICY.country,
                    returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted',
                  }
                : {
                    '@type': 'MerchantReturnPolicy',
                    applicableCountry: RETURN_POLICY.country,
                    returnPolicyCategory:
                      'https://schema.org/MerchantReturnFiniteReturnWindow',
                    merchantReturnDays: RETURN_POLICY.days,
                    returnMethod: 'https://schema.org/ReturnByMail',
                    returnFees: RETURN_POLICY.returnFeesCustomerResponsibility
                      ? 'https://schema.org/ReturnShippingFees'
                      : 'https://schema.org/FreeReturn',
                    restockingFee: RETURN_POLICY.restockingFeePercent,
                  },
              shippingDetails: shippingDetailsJsonLd(),
            })),
          },
        }}
      />

      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Shop', path: '/shop' },
          ...(product.category
            ? [
                {
                  name: categoryBy(product.category).label,
                  path: `/shop/${product.category}`,
                },
              ]
            : []),
          { name: formatLabel(product.title), path: `/shop/${product.slug}` },
        ])}
      />

      {/* Product layout: title over gallery (2/3) + info (1/3) */}
      <div className="grid grid-cols-1 gap-x-[10px] md:grid-cols-3">
        {/* Title row */}
        {/* The page's single <h1>: the product itself, not the word SHOP.
            `as` keeps the existing H2 styling while fixing the element. */}
        <H2 as="h1" className="mb-[10px] border-b border-oslo pb-[10px] md:col-span-2">
          {formatLabel(product.title)}
        </H2>
        <div className="mb-[10px] hidden border-b border-oslo md:col-start-3 md:block" />

        {/* Gallery: main image + clickable thumbnails (interactive) */}
        <div className="md:col-span-2 md:row-start-2">
          <ProductGallery images={imageUrls} />
        </div>

        {/* Info */}
        <div className="mt-[30px] flex flex-col gap-[20px] md:col-start-3 md:row-start-2 md:mt-0">
          {purchaseVariants.length > 0 ? (
            <ProductPurchase
              productId={product._id}
              title={formatLabel(product.title)}
              specs={specs}
              variants={purchaseVariants}
              imageUrl={thumbUrl}
              ring={product.category === 'rings'}
              engraving={product.category === 'rings' && Boolean(product.offerEngraving)}
            />
          ) : (
            <SpecList specs={specs} />
          )}

          {/* The CMS description. Queried since day one but never rendered,
              which left the PDP with no prose for search engines to read. */}
          {product.description && (
            <div>
              <P1 className="mb-[10px] font-bold">Description</P1>
              <div className="type-p1 flex flex-col gap-[10px] text-graphite">
                <PortableText value={product.description} />
              </div>
            </div>
          )}

          {/* Shipping, then After Care, each collapsed behind its heading. */}
          <div className="flex flex-col gap-[10px]">
            <Disclosure title="Shipping & Returns">
              {/* One rate per row, laid out like the cart's shipping summary. */}
              <P1 className="font-bold">Shipping</P1>
              <dl className="flex flex-col gap-[8px]">
                {[
                  ['UK', UK_TRANSIT, formatPence(SHIPPING_RATES.domesticPence)],
                  [
                    'International',
                    INTERNATIONAL_TRANSIT,
                    formatPence(SHIPPING_RATES.internationalPence),
                  ],
                ].map(([label, transit, value]) => (
                  <div key={label} className="flex justify-between gap-[10px]">
                    <dt className="text-graphite">
                      {label}
                      <span className="type-p2 block text-oslo">{deliveryEstimate(transit)}</span>
                    </dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <P1>
                <BoldText text={TRACKING_NOTE} />
              </P1>
              <P1>
                <BoldText text={INTERNATIONAL_DUTIES_NOTE} />
              </P1>
              {hasSilverVariant && <P1 className="text-oslo">{EU_PAUSE_NOTICE}</P1>}
              <P1 className="mt-[10px] font-bold">Returns</P1>
              {hasInStock && <P1>{RETURNS_SHORT_IN_STOCK}</P1>}
              {hasMadeToOrder && <P1>{RETURNS_SHORT_MADE_TO_ORDER}</P1>}
              <Link
                href="/shipping#returns"
                className="w-fit underline underline-offset-4 hover:text-redcurrent"
              >
                Full shipping &amp; returns policy
              </Link>
            </Disclosure>

            {product.careInstructions && (
              <Disclosure title="After Care">
                <P1 className="whitespace-pre-line">{product.careInstructions}</P1>
              </Disclosure>
            )}
          </div>
        </div>
      </div>

      {/* Ring size chart — only relevant for rings */}
      {product.category === 'rings' && (
        <div className="mt-[40px] md:mt-[60px]">
          <RingSizeChart
            largeSizes={chartLargeSizes(purchaseVariants.map((v) => v.largeSizes))}
            guide={<RingSizeGuide content={ringGuide} headingAs="h3" compact />}
          />
        </div>
      )}
    </ShopLayout>
  );
}
