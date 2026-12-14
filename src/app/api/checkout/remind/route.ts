import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { stripe } from '@/lib/stripe';
import { rateLimit, clientIp } from '@/lib/rateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SECRET_RE = /^(cs_(?:live|test)_[A-Za-z0-9]+)_secret_[A-Za-z0-9]+$/;

const bodySchema = z.object({
  clientSecret: z.string().regex(SECRET_RE),
  remind: z.boolean(),
});

function sameSecret(a: string, b: string | null): boolean {
  if (!b) return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * POST /api/checkout/remind — the opt-out tickbox on the payment step.
 *
 * Sets the open checkout's `remind` flag in place, so ticking it never
 * reloads Stripe's form (and loses what the buyer has typed). Authenticated
 * with `clientSecret` so only the browser that opened the session can mutate
 * its reminder flag (or trigger an opt-out on expiry).
 */
export async function POST(req: Request) {
  if (rateLimit(`checkout-remind:${clientIp(req)}`, { windowMs: 60_000, max: 20 })) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  const { clientSecret, remind } = parsed.data;
  const sessionId = SECRET_RE.exec(clientSecret)?.[1];
  if (!sessionId) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (!sameSecret(clientSecret, session.client_secret)) {
      return NextResponse.json({ error: 'Not authorised.' }, { status: 403 });
    }
    if (session.status !== 'open') return NextResponse.json({ ok: false }, { status: 409 });
    await stripe.checkout.sessions.update(sessionId, { metadata: { remind: remind ? '1' : '0' } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[checkout-remind] failed', err);
    return NextResponse.json({ error: 'Could not save.' }, { status: 500 });
  }
}
