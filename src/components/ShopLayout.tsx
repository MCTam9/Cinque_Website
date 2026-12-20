import type { ElementType } from 'react';
import Link from 'next/link';
import { contentPadY, shellGrid } from '@/components/Container';
import { H1, P2 } from '@/components/typography';
import CategoryDisclosure from '@/components/CategoryDisclosure';
import Announcements from '@/components/Announcements';
import { AVAILABILITY_GROUPS } from '@/lib/shop/availability';

/**
 * Shared Shop chrome (Figma): the SHOP heading + subtitle in the centre column
 * with a rule beneath it, and a matching rule above the AVAILABILITY sidebar
 * in the left 0.25fr gutter. Catalog (Shop) and product page (PDP) both render
 * inside it; `children` go in the centre column. `filterable` shows the mobile
 * AVAILABILITY control (catalog only).
 */
// 'All' plus the sections of the /shop grid (src/lib/shop/availability.ts),
// linked as anchors on that one page rather than as routes of their own. The
// category routes (/shop/rings, …) still exist for search — they are just no
// longer listed here.
const SECTIONS = [
  { label: 'All', value: 'all', href: '/shop' },
  ...AVAILABILITY_GROUPS.map((g) => ({ label: g.label, value: g.value, href: `/shop#${g.value}` })),
] as const;

function SectionList({ active }: { active: string }) {
  return (
    <ul className="flex flex-col gap-[10px]">
      {SECTIONS.map((m) => {
        const isActive = m.value === active;
        return (
          <li key={m.value}>
            <Link
              href={m.href}
              className={`type-h3 transition-colors ${
                isActive
                  ? 'text-redcurrent underline underline-offset-4'
                  : 'text-graphite hover:text-redcurrent'
              }`}
            >
              {m.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default function ShopLayout({
  active = 'all',
  filterable = false,
  titleHref,
  titleAs,
  announcementPage = 'shop',
  children,
}: {
  active?: string;
  filterable?: boolean;
  /** When set, the SHOP title becomes a link (e.g. back to /shop from a PDP). */
  titleHref?: string;
  /**
   * Element for the SHOP title. Defaults to `h1` for the catalog itself; pages
   * nested inside this chrome (a PDP, a category listing) pass `"p"` so their
   * own subject gets the page's single <h1> instead of the word "SHOP".
   * Visual styling is unchanged either way.
   */
  titleAs?: ElementType;
  /** Which Admin announcements show under the heading: the Shop's or product pages'. */
  announcementPage?: 'shop' | 'product';
  children: React.ReactNode;
}) {
  return (
    <div className={`${shellGrid} ${contentPadY}`}>
      {/* Rule above the sidebar (left gutter) — aligns with the header rule */}
      <div className="hidden border-b border-oslo md:col-start-1 md:row-start-1 md:block" />

      {/* Header — centre column, with rule beneath */}
      <header className="flex items-end justify-between border-b border-oslo pb-[10px] md:col-start-2 md:row-start-1">
        {titleHref ? (
          <Link href={titleHref} className="hover:text-redcurrent">
            <H1 as={titleAs}>SHOP</H1>
          </Link>
        ) : (
          <H1 as={titleAs}>SHOP</H1>
        )}
        <Link
          href="/studio#contact"
          className="type-p1 hidden text-right text-oslo hover:text-redcurrent md:block"
        >
          Contact us if you would like a bespoke commission
        </Link>
        {filterable && (
          <CategoryDisclosure label="AVAILABILITY" className="md:hidden">
            <SectionList active={active} />
          </CategoryDisclosure>
        )}
      </header>

      {/* Section sidebar — left gutter (desktop), top-aligned with the grid */}
      <aside className="hidden pt-[10px] md:col-start-1 md:row-start-2 md:block md:pr-4">
        <P2 className="mb-[10px] text-oslo">AVAILABILITY</P2>
        <SectionList active={active} />
      </aside>

      {/* Centre column content, under the announcement hanging off the rule */}
      <div className="md:col-start-2 md:row-start-2">
        <Announcements page={announcementPage} />
        <div className="pt-[10px]">{children}</div>
      </div>
    </div>
  );
}
