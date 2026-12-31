import Link from 'next/link';
import BoldText from '@/components/BoldText';
import { P1 } from '@/components/typography';
import { DUTIES_CALCULATOR, importChargesNotice, type ShipCountry } from '@/lib/shop/shipping';

const linkClass = 'underline underline-offset-4 hover:text-redcurrent';

/**
 * The checkout's import-charges notice for `country`: who sets the charges,
 * that the buyer pays them, and where to estimate them (a third-party
 * calculator; no per-country customs links, as we ship almost everywhere).
 * We deliberately quote no
 * figure of our own: rates turn on product code, value, exchange rate and
 * state or province, and a wrong estimate is worse than none.
 *
 * Renders nothing for the UK. Boxed and in full-strength text, not the muted
 * oslo of the surrounding notes, so it can't be skimmed past before paying.
 */
export default function ImportChargesNotice({
  country,
  className = '',
}: {
  country: ShipCountry;
  className?: string;
}) {
  const notice = importChargesNotice(country);
  if (!notice) return null;

  return (
    <div className={`flex flex-col gap-[6px] border border-graphite p-[10px] ${className}`}>
      <P1 className="font-bold text-graphite">Import duties &amp; taxes</P1>
      <P1 className="text-graphite"><BoldText text={notice} /></P1>
      {/* One link per line. */}
      <P1 className="text-oslo">
        <a
          href={DUTIES_CALCULATOR.url}
          target="_blank"
          rel="noopener noreferrer"
          className={linkClass}
        >
          Estimate with {DUTIES_CALCULATOR.name}
        </a>{' '}
        (third party, a rough guide only)
      </P1>
      <P1 className="text-oslo">
        <Link href="/shipping#duties" className={linkClass}>
          Shipping &amp; returns
        </Link>
      </P1>
    </div>
  );
}
