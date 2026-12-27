'use client';

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useRouter } from 'next/navigation';
import { useCart } from '@/store/cart';
import { formatGBP } from '@/lib/products';
import { CUSTOM_SIZE_MAX, ENGRAVING_PRICE_PENCE } from '@/lib/shop/madeToOrder';
import { H3, P1 } from '@/components/typography';
import { RING_SIZE_CHART_ID } from '@/components/RingSizeChart';
import RingSizePicker from '@/components/RingSizePicker';
import { EngravingOption, NotesOption } from '@/components/MadeToOrderExtras';
import { LARGE_SIZE_LETTERS, ringSizeCharge, type LargeSizes } from '@/lib/shop/ringSizes';
import { formatPence, inStockLine } from '@/lib/shop/shipping';

export interface PurchaseVariant {
  key: string;
  sku: string;
  /** e.g. "9ct Yellow Gold"; groups the variants into the Material choice. */
  material?: string;
  /** Its stone, e.g. "Pearl": named after the material in its box. */
  stone?: string;
  /** A stocked size, e.g. "M"; none for made to order. */
  size?: string;
  /** What the cart line and order add to the title, e.g. "14ct Gold" (see variantDetail). */
  detail?: string;
  /** A made-to-order ring's sizes above UK T and their surcharge, if it offers them. */
  largeSizes?: LargeSizes | null;
  label: string; // full label for a11y
  priceGBP: number;
  inStock: boolean;
  /** Stocked sizes only: how many are left, when it's down to the low-stock threshold. */
  stockLeft?: number;
  /** Made to order: the customer types their own size; never stock-limited. */
  madeToOrder: boolean;
  /** Allow Backorder on and none left: sold anyway, made to order. */
  backorder?: boolean;
  /** Made to order or backordered: the line under the price ("Ships in 8–12 weeks"). */
  leadTime?: string;
}

/**
 * One label/value row, as on the product card: label left, value right. A
 * choice has no value: its buttons (`children`) go on the line below, the
 * picked one showing what's chosen.
 */
function SpecRow({
  label,
  value,
  children,
}: {
  label: string;
  value?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[auto_1fr] gap-x-[10px] type-p1">
      <dt className="text-oslo">{label}</dt>
      {value !== undefined && <dd className="text-right text-graphite">{value}</dd>}
      {/* 10px above the buttons, and below them unless the list ends here,
          the same rhythm as the made-to-order fields underneath. */}
      {children && (
        <dd className="col-span-2 pt-[10px] [div:not(:last-child)>&]:pb-[10px]">{children}</dd>
      )}
    </div>
  );
}

export interface Spec {
  label: string;
  value: ReactNode;
}

/** The PDP's spec rows on their own, for a product with nothing to buy. */
export function SpecList({ specs }: { specs: Spec[] }) {
  return (
    <dl className="flex flex-col gap-0.5">
      {specs.map((s) => (
        <SpecRow key={s.label} {...s} />
      ))}
    </dl>
  );
}

interface Option {
  id: string;
  text: string;
  selected: boolean;
  available: boolean;
  onSelect: () => void;
  /** Picking it unfolds the group's panel (Made to Order). */
  opensPanel?: boolean;
}

/**
 * A choice as one box: its options share a border, split by hairlines (a
 * column for long names like materials, a row for sizes), and a red outline
 * (1.5px, a touch heavier than the hairlines) slides to the picked one. Sold-out options are struck through. Where an
 * option opens a `panel` (Made to Order's size and extras), picking it
 * unfolds the panel under the box and the outline takes in both, like a tab;
 * that option goes last, so the tab sits on the box's bottom edge.
 */
function OptionGroup({
  label,
  options,
  column = false,
  panel,
}: {
  label: string;
  options: Option[];
  column?: boolean;
  panel?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const panelRef = useRef<HTMLDivElement>(null);
  const picked = options.find((o) => o.selected);
  const pickedId = picked?.id;
  const open = Boolean(panel && picked?.opensPanel);
  const [outline, setOutline] = useState<Rect | null>(null);
  const [slide, setSlide] = useState(false);
  const layout = options.map((o) => o.id).join(' ');

  // Lay the outline over the picked option (1px out, over the hairlines),
  // and again whenever the box changes size. Measured unrounded: offsetLeft
  // and offsetWidth are whole pixels, which leaves a sliver of the grey line
  // showing beside the red at fractional widths or browser zoom.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const place = () => {
      const b = pickedId && buttons.current.get(pickedId);
      if (!b) return setOutline(null);
      const outer = el.getBoundingClientRect();
      const r = b.getBoundingClientRect();
      setOutline({
        left: r.left - outer.left - el.clientLeft - 1,
        top: r.top - outer.top - el.clientTop - 1,
        width: r.width + 2,
        height: r.height + 2,
      });
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(el);
    return () => observer.disconnect();
  }, [pickedId, layout]);

  // Placed without motion on load; from then on it slides.
  useEffect(() => {
    if (!outline || slide) return;
    const frame = requestAnimationFrame(() => setSlide(true));
    return () => cancelAnimationFrame(frame);
  }, [outline, slide]);

  // A folded panel's fields stay out of the tab order.
  useEffect(() => {
    if (panelRef.current) panelRef.current.inert = !open;
  }, [open]);

  return (
    <div>
      <div
        ref={box}
        role="radiogroup"
        aria-label={label}
        // The hairlines are the background showing between options; it stops
        // at the border, so an open panel can take the bottom edge away.
        className={`relative flex gap-px border border-graphite bg-graphite bg-clip-padding transition-colors ${
          column ? 'flex-col' : ''
        } ${open ? 'border-b-transparent' : ''}`}
      >
        {options.map((o) => (
          <button
            key={o.id}
            ref={(el) => {
              if (el) buttons.current.set(o.id, el);
              else buttons.current.delete(o.id);
            }}
            type="button"
            role="radio"
            aria-checked={o.selected}
            onClick={o.onSelect}
            disabled={!o.available}
            // A column (materials) wraps a long name onto a second line rather
            // than running out of the box; a row (sizes) stays on one line.
            className={`type-p1 flex min-h-[40px] flex-1 items-center justify-center bg-cararra px-[10px] text-center transition-colors ${
              column ? 'py-[8px]' : 'whitespace-nowrap'
            } ${
              o.selected ? 'text-redcurrent' : 'text-graphite hover:text-redcurrent'
            } disabled:cursor-not-allowed disabled:text-oslo disabled:line-through`}
          >
            {o.text}
          </button>
        ))}
        {outline && (
          <>
            {/* The open panel's top edge, under the options before the picked
                one, up to the outline. Drawn only where it shows, never over
                another line, so no grey peeks through at the joins. */}
            <span
              aria-hidden
              style={{ left: -1, width: outline.left + 2 }}
              className={`pointer-events-none absolute -bottom-px h-[1.5px] bg-redcurrent ${
                open ? 'opacity-100' : 'opacity-0'
              } ${
                slide
                  ? 'transition-[width,opacity] duration-[250ms] ease-out motion-reduce:transition-none'
                  : ''
              }`}
            />
            {/* Open at the bottom, into the panel. */}
            <span
              aria-hidden
              style={outline}
              className={`pointer-events-none absolute border-[1.5px] border-redcurrent ${
                open ? 'border-b-0' : ''
              } ${
                slide
                  ? 'transition-[left,top,width,height] duration-[250ms] ease-out motion-reduce:transition-none'
                  : ''
              }`}
            />
          </>
        )}
      </div>
      {panel && (
        <div
          className={`grid transition-[grid-template-rows] duration-[250ms] ease-out motion-reduce:transition-none ${
            open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
          }`}
        >
          <div className="overflow-hidden">
            <div
              ref={panelRef}
              className="border-x-[1.5px] border-b-[1.5px] border-redcurrent p-[10px]"
            >
              {panel}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// A type, not an interface: it is passed as `style`, whose type gains an index
// signature from Sanity's UI package that an interface can't satisfy.
type Rect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

/** A variant's place in the Size choice. */
/** Sizes small to large: letters alphabetically, numbers by value ("9" before "10"). */
const SIZE_ORDER = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

const sizeOf = (v: PurchaseVariant) => (v.madeToOrder ? 'Made to Order' : (v.size ?? v.sku));

/**
 * Phones only: the price and next step, held at the bottom of the screen while
 * the Add to cart button (`buttonRef`) is still further down the page. It
 * slides away once the button is reached, and stays away below it, so it never
 * covers the footer.
 */
function StickyBuyBar({
  buttonRef,
  price,
  label,
  onClick,
}: {
  buttonRef: RefObject<HTMLButtonElement | null>;
  price: string;
  label: string;
  onClick: () => void;
}) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const button = buttonRef.current;
    if (!button) return;
    // The root reaches far above the screen, so a button already scrolled past
    // counts as reached: only one still below the screen shows the bar.
    const observer = new IntersectionObserver(([entry]) => setShow(!entry.isIntersecting), {
      rootMargin: '100000px 0px 0px 0px',
    });
    observer.observe(button);
    return () => observer.disconnect();
  }, [buttonRef]);

  return (
    <div
      inert={!show}
      className={`fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-[20px] border-t border-graphite bg-cararra px-5 pt-[10px] pb-[calc(10px+env(safe-area-inset-bottom))] transition-[transform,visibility] duration-[250ms] ease-out motion-reduce:transition-none md:hidden ${
        show ? 'visible translate-y-0' : 'invisible translate-y-full'
      }`}
    >
      <H3 as="p" className="shrink-0">
        {price}
      </H3>
      <button
        type="button"
        onClick={onClick}
        className="type-h3 min-h-[48px] flex-1 bg-graphite text-cararra transition-colors hover:bg-redcurrent"
      >
        {label}
      </button>
    </div>
  );
}

/**
 * PDP purchase panel (Figma). The product's spec rows (Drop, Edition) run
 * straight on into its choices, Material then Size, so the whole block reads
 * as one list in the card's order. Each choice is one box under its label
 * (see OptionGroup), the picked option outlined in red, even when there's
 * only one to pick: the box is the value, never repeated beside the label. A
 * material names its stone after the metal ("14ct Yellow Gold, Pearl"), as
 * the card does.
 *
 * Picking Made to Order unfolds its panel under the Size box: the required
 * size (a UK/US/EU/JP wheel for rings, free text otherwise) and, on rings, a
 * paid engraving where the Admin offers one. A ring with larger sizes (UK U
 * and up) adds their surcharge when one is picked. A made-to-order ring's
 * notes follow the Size box. Below, the dispatch time sits beside the price,
 * over the Add to cart button, which waits until a size is given.
 */
export default function ProductPurchase({
  productId,
  title,
  specs = [],
  variants,
  imageUrl,
  ring = false,
  engraving: offerEngraving = false,
}: {
  productId: string;
  title: string;
  /** Rows above the choices, e.g. Drop and Edition. */
  specs?: Spec[];
  variants: PurchaseVariant[];
  imageUrl?: string;
  /** Rings: pick the size on a UK/US/EU/JP wheel (not free text) and link the chart below. */
  ring?: boolean;
  /** Ring with "Offer engraving" on in the Admin: made to order can add a £30 engraving. */
  engraving?: boolean;
}) {
  const addLine = useCart((s) => s.addLine);
  const router = useRouter();
  const firstAvailable = variants.find((v) => v.inStock) ?? variants[0];
  const [selectedKey, setSelectedKey] = useState(firstAvailable?.key);
  const [customSize, setCustomSize] = useState('');
  const [engraving, setEngraving] = useState('');
  const [notes, setNotes] = useState('');
  // The first piece in stock is picked on load; the sticky bar only adds one
  // the customer picked themselves, so nobody buys a size they haven't seen.
  const [chosen, setChosen] = useState(variants.length === 1 && !variants[0].size);
  const optionsRef = useRef<HTMLDListElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);

  const selected = variants.find((v) => v.key === selectedKey) ?? firstAvailable;

  // Material, then Size within the selected material.
  const materials = [...new Set(variants.map((v) => v.material).filter((m): m is string => !!m))];
  const ofMaterial = variants.filter((v) => v.material === selected?.material);
  const showSize = ofMaterial.length > 1 || ofMaterial.some((v) => v.madeToOrder || v.size);

  // The stone a material's box names: the picked piece's, else its first.
  const stoneIn = (material: string) =>
    (selected?.material === material ? selected : variants.find((v) => v.material === material))
      ?.stone;

  // A new material keeps the size where it can, else its first piece in stock.
  const pickMaterial = (material: string) => {
    const options = variants.filter((v) => v.material === material);
    const next =
      options.find((v) => v.inStock && selected && sizeOf(v) === sizeOf(selected)) ??
      options.find((v) => v.inStock) ??
      options[0];
    if (next) setSelectedKey(next.key);
    // A material that comes in sizes still leaves the size to pick.
    if (options.length === 1 && !options[0].size) setChosen(true);
  };

  const largeSizes = selected?.largeSizes ?? null;
  // What a larger size's surcharge pays for (gold, on a gold and silver ring).
  const extraMetal =
    ['gold', 'silver'].find((m) => selected?.material?.toLowerCase().includes(m)) ?? 'metal';
  const size = customSize.trim();
  const needsSize = Boolean(selected?.madeToOrder);
  // Notes exist on any made-to-order ring; engraving only where the Admin offers it.
  const extras = needsSize && ring;
  const engravingText = extras && offerEngraving ? engraving.trim() : '';
  const notesText = extras ? notes.trim() : '';
  const engravingGBP = engravingText ? ENGRAVING_PRICE_PENCE : 0;
  // What the checkout API will charge for this size (UK U and up).
  const largeSizeGBP =
    needsSize && ring && size ? ringSizeCharge(size, largeSizes).surchargeGBP : 0;
  // A ring size must be one this variant offers (a material switch can take
  // away the larger ones).
  const sizeOk = !needsSize || (size.length > 0 && (!ring || ringSizeCharge(size, largeSizes).ok));
  const canAdd = Boolean(selected?.inStock) && sizeOk;

  const handleAdd = () => {
    if (!selected || !canAdd) return;
    addLine({
      productId,
      variantKey: selected.key,
      sku: selected.sku,
      title: selected.detail ? `${title} — ${selected.detail}` : title,
      unitPriceGBP: selected.priceGBP,
      quantity: 1,
      imageUrl,
      ...(needsSize ? { madeToOrder: true, customSize: size } : {}),
      ...(selected.backorder ? { backorder: true } : {}),
      ...(selected.leadTime ? { leadTime: selected.leadTime } : {}),
      ...(largeSizeGBP ? { largeSizeGBP } : {}),
      ...(engravingText ? { engraving: engravingText, engravingGBP } : {}),
      ...(notesText ? { notes: notesText } : {}),
    });
    // Jump to the cart, which shows the "added" confirmation.
    router.push(`/cart?added=${encodeURIComponent(title)}`);
  };

  // The sticky bar: adds a finished choice, otherwise leads to the choices.
  const readyToAdd = chosen && canAdd;
  const forSale = variants.filter((v) => v.inStock);
  const lowest = Math.min(...forSale.map((v) => v.priceGBP));
  const total = selected ? selected.priceGBP + engravingGBP + largeSizeGBP : 0;
  const barPrice = chosen
    ? formatGBP(total)
    : `${forSale.some((v) => v.priceGBP !== lowest) ? 'From ' : ''}${formatGBP(lowest)}`;
  const showOptions = () =>
    optionsRef.current?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    });

  // Stocked sizes small to large, whatever order the Admin lists them in
  // (J, K, M, P; K before K½; 40cm before 45cm); Made to Order last, where
  // its panel opens.
  const sizes = [...ofMaterial].sort(
    (a, b) =>
      Number(a.madeToOrder) - Number(b.madeToOrder) ||
      SIZE_ORDER.compare(a.size ?? '', b.size ?? '')
  );

  // What Made to Order unfolds: the size (required, dark) with the larger-size
  // note under it, then on rings the optional engraving in
  // a grey box. Notes go under the Size box, outside the panel.
  const madeToOrder = (
    <div className="flex flex-col gap-[10px]">
      {/* Each box turns red once it's filled in, like a picked option. */}
      <div className={`border transition-colors ${size ? 'border-redcurrent' : 'border-graphite'}`}>
        {ring ? (
          <RingSizePicker onChange={setCustomSize} largeSizes={largeSizes} />
        ) : (
          <input
            type="text"
            value={customSize}
            onChange={(e) => setCustomSize(e.target.value)}
            maxLength={CUSTOM_SIZE_MAX}
            required
            aria-label="Your size"
            placeholder="Your size, e.g. 45cm"
            className={`type-p1 min-h-[40px] w-full bg-transparent px-[10px] placeholder:text-graphite focus:outline-none ${
              size ? 'text-redcurrent' : 'text-graphite'
            }`}
          />
        )}
      </div>
      {ring && largeSizes && (
        <p className="type-p2 text-oslo">
          {`Sizes ${LARGE_SIZE_LETTERS[0]}–${largeSizes.upTo}${
            largeSizes.surchargeGBP
              ? ` add ${formatPence(largeSizes.surchargeGBP)} for the extra ${extraMetal}`
              : ' are made to order too'
          }.`}
        </p>
      )}
      {extras && offerEngraving && (
        <div
          className={`border transition-colors ${
            engraving.trim() ? 'border-redcurrent' : 'border-oslo/50'
          }`}
        >
          <EngravingOption value={engraving} onChange={setEngraving} />
        </div>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-[20px]">
      {/* scroll-mt clears the sticky header when the bar scrolls here. */}
      <dl ref={optionsRef} className="flex scroll-mt-[80px] flex-col gap-0.5">
        {specs.map((spec) => (
          <SpecRow key={spec.label} {...spec} />
        ))}
        {materials.length > 0 && (
          <SpecRow label="Material">
            <OptionGroup
              label="Material"
              column
              options={materials.map((m) => ({
                id: m,
                text: [m, stoneIn(m)].filter(Boolean).join(', '),
                selected: m === selected?.material,
                available: variants.some((v) => v.material === m && v.inStock),
                onSelect: () => pickMaterial(m),
              }))}
            />
          </SpecRow>
        )}
        {showSize && selected && (
          <SpecRow label="Size">
            <OptionGroup
              label="Size"
              column={sizes.length > 4}
              options={sizes.map((v) => ({
                id: v.key,
                text: sizeOf(v),
                selected: v.key === selected.key,
                available: v.inStock,
                onSelect: () => {
                  setSelectedKey(v.key);
                  setChosen(true);
                },
                opensPanel: v.madeToOrder,
              }))}
              panel={madeToOrder}
            />
            {/* On every ring, under the sizes (and the made-to-order panel
                when it's open): jumps to the chart below, which opens itself. */}
            {ring && (
              <a
                href={`#${RING_SIZE_CHART_ID}`}
                className="type-p1 mt-[10px] block w-fit text-oslo underline underline-offset-4 hover:text-redcurrent"
              >
                Ring size chart
              </a>
            )}
          </SpecRow>
        )}
      </dl>

      {/* Notes sit apart from the size and engraving: they're about an agreed
          change to the order, not part of choosing the piece. */}
      {extras && (
        <div className="border border-oslo/50">
          <NotesOption value={notes} onChange={setNotes} />
        </div>
      )}

      <div className="flex items-baseline justify-between gap-[10px]">
        {selected?.inStock && (
          <P1 className="text-graphite">{selected.leadTime ?? inStockLine(selected.stockLeft)}</P1>
        )}
        <H3 as="p" className="ml-auto shrink-0 text-right">
          {selected ? formatGBP(total) : '—'}
        </H3>
      </div>

      <button
        ref={addRef}
        type="button"
        onClick={handleAdd}
        disabled={!canAdd}
        // Matches the size sheet's Done button: solid graphite, red on hover.
        className="type-h3 min-h-[48px] w-full bg-graphite text-cararra transition-colors hover:bg-redcurrent disabled:bg-oslo disabled:hover:bg-oslo"
      >
        {!selected?.inStock
          ? 'Sold out'
          : needsSize && !size
            ? ring
              ? 'Choose your size'
              : 'Enter your size'
            : 'Add to cart'}
      </button>

      {forSale.length > 0 && (
        <StickyBuyBar
          buttonRef={addRef}
          price={barPrice}
          label={readyToAdd ? 'Add to cart' : showSize ? 'Choose size' : 'Choose material'}
          onClick={readyToAdd ? handleAdd : showOptions}
        />
      )}
    </div>
  );
}
