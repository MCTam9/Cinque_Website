import 'server-only';
import { CHRISTMAS_CUTOFF_LABEL, MADE_TO_ORDER_LEAD_TIME } from '@/lib/shop/madeToOrder';
import { AGENT_DRAFT_HEADER, Mailbox, type IndexedMessage } from './imap';
import { hasFailedSenderAuth, isContactForm, orderAlertNumber } from './filters';
import { sanityWriteClient } from '@/lib/sanity/writeClient';
import { draftMime, newText, replySubject } from './text';
import {
  buildIndex,
  hashId,
  hasDraftAfter,
  isAnswered,
  lastMessage,
  ownAddress,
  type MailIndex,
  type Thread,
} from './threads';
import {
  cleanNote,
  followUpDue,
  keyOf,
  loadEnquiries,
  patchEnquiry,
  syncFields,
  type EnquiryDoc,
  type EnquiryTopic,
  type FollowUpReason,
} from './enquiries';
import {
  customerContext,
  orderedSince,
  unverifiedCustomerContext,
  type CustomerContext,
} from './customerContext';
import { isSealedUnchanged, issueTicket, sealDraft } from './auth';

/**
 * What the inbox agent's endpoints do. Every rule that keeps it safe lives
 * here rather than in its instructions: who a draft is addressed to, which
 * thread it joins, whose orders it can see, and that the only thing it can
 * ever write to the mailbox is a draft.
 */

export type ItemKind = 'new' | 'followUp' | 'track';

/** New customer emails are picked up for this long after they arrive. */
const NEW_WINDOW_DAYS = 3;
/** Conversations the studio answered directly, offered for tracking, this far back. */
const TRACK_WINDOW_DAYS = 30;
const MAX_ITEMS = { new: 15, followUp: 10, track: 10 };

const DAY = 86_400_000;
const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64url');

export function parseItemId(id: string): { kind: ItemKind; messageId: string } | null {
  const m = /^(new|followUp|track)\.([A-Za-z0-9_-]{4,400})$/.exec(id);
  if (!m) return null;
  const messageId = Buffer.from(m[2], 'base64url').toString('utf8');
  return /^<[^<>\s]+>$/.test(messageId) ? { kind: m[1] as ItemKind, messageId } : null;
}

// ── Queue ──

export interface QueueItem {
  id: string;
  kind: ItemKind;
  /** For follow-ups: why one is due. */
  reason?: FollowUpReason;
}

/** The latest customer message in `t` still waiting for a reply or a draft. */
function waitingInbound(
  t: Thread,
  doc: EnquiryDoc | undefined,
  now: number
): IndexedMessage | null {
  if (doc?.status === 'ignored') return null;
  const m = t.inbound.at(-1);
  if (!m || now - m.date > NEW_WINDOW_DAYS * DAY) return null;
  if (isAnswered(t, m) || hasDraftAfter(t, m.date)) return null;
  if (doc?.handled?.includes(hashId(m.messageId))) return null;
  return m;
}

/**
 * The shop orders among `orderNumbers` whose buyer left notes on a line at
 * checkout. Bespoke payment links are left out: their notes are the
 * workshop's own. If Sanity can't be reached, none: an alert is then skipped
 * this run rather than drafted.
 */
async function ordersWithNotes(orderNumbers: string[]): Promise<Set<string>> {
  if (orderNumbers.length === 0) return new Set();
  try {
    const found = await sanityWriteClient.fetch<string[]>(
      `*[_type == "order" && orderNumber in $nums && coalesce(source, "") != "payment_link"
         && count(lines[length(coalesce(notes, "")) > 0]) > 0].orderNumber`,
      { nums: orderNumbers }
    );
    return new Set(found);
  } catch {
    return new Set();
  }
}

export async function queue(now = Date.now()): Promise<QueueItem[]> {
  const docs = await loadEnquiries();
  const byKey = new Map(docs.map((d) => [keyOf(d), d]));

  return Mailbox.with(async (mb) => {
    const idx = await buildIndex(mb);
    const items: QueueItem[] = [];

    // Keep the tracker in step with the mailbox.
    for (const doc of docs) {
      const t = idx.byKey.get(keyOf(doc));
      if (!t) continue;
      const { unset, ...set } = syncFields(doc, t, now);
      if (Object.keys(set).length || unset?.length) {
        await patchEnquiry(keyOf(doc), t, set, { unset });
        Object.assign(doc, set);
        for (const f of unset ?? []) delete (doc as unknown as Record<string, unknown>)[f];
      }
    }

    const waiting = idx.threads.flatMap((t) => {
      const m = waitingInbound(t, byKey.get(t.key), now);
      return m ? [m] : [];
    });
    // New-order alerts get a reply only when the buyer left notes at checkout.
    const withNotes = await ordersWithNotes(
      waiting.flatMap((m) => orderAlertNumber(m, ownAddress()) ?? [])
    );
    for (const m of waiting) {
      const alert = orderAlertNumber(m, ownAddress());
      if (alert && !withNotes.has(alert)) continue;
      items.push({ id: `new.${b64(m.messageId)}`, kind: 'new' });
    }

    for (const doc of docs) {
      const t = idx.byKey.get(keyOf(doc));
      if (!t) continue;
      const reason = followUpDue(doc, t, now);
      if (!reason) continue;
      const email = t.customer?.address;
      if (email && doc.firstAt && (await orderedSince(email, Date.parse(doc.firstAt)))) {
        await patchEnquiry(keyOf(doc), t, { status: 'ordered' });
        continue;
      }
      const last = lastMessage(t)!;
      items.push({ id: `followUp.${b64(last.messageId)}`, kind: 'followUp', reason });
    }

    // Conversations the studio answered itself, not yet tracked: the agent
    // classifies them so they can be followed up too.
    for (const t of idx.threads) {
      if (byKey.has(t.key) || t.inbound.length === 0 || !t.customer) continue;
      const last = lastMessage(t);
      if (!last || last.box !== 'sent' || now - last.date > TRACK_WINDOW_DAYS * DAY) continue;
      if (hasDraftAfter(t, last.date)) continue;
      items.push({ id: `track.${b64(last.messageId)}`, kind: 'track' });
    }

    const counts = { new: 0, followUp: 0, track: 0 };
    return items.filter((i) => ++counts[i.kind] <= MAX_ITEMS[i.kind]);
  });
}

// ── One item ──

interface Resolved {
  idx: MailIndex;
  thread: Thread;
  target: IndexedMessage;
  doc?: EnquiryDoc;
  reason?: FollowUpReason;
}

/** Find an item's thread and check it still needs what the kind says. */
async function resolve(
  mb: Mailbox,
  id: string,
  now = Date.now()
): Promise<Resolved | { error: string }> {
  const parsed = parseItemId(id);
  if (!parsed) return { error: 'Unknown item.' };
  const idx = await buildIndex(mb);
  const thread = idx.byMessageId.get(parsed.messageId);
  const target = thread?.messages.find((m) => m.messageId === parsed.messageId);
  if (!thread || !target || !thread.customer?.address) return { error: 'Item not found.' };
  const doc = (await loadEnquiries()).find((d) => keyOf(d) === thread.key);

  if (parsed.kind === 'new') {
    if (
      target.box !== 'inbox' ||
      waitingInbound(thread, doc, now)?.messageId !== target.messageId
    ) {
      return { error: 'Already handled.' };
    }
    return { idx, thread, target, doc };
  }
  const last = lastMessage(thread);
  if (
    target.box !== 'sent' ||
    last?.messageId !== target.messageId ||
    hasDraftAfter(thread, target.date)
  ) {
    return { error: 'Already handled.' };
  }
  if (parsed.kind === 'followUp') {
    const reason = doc ? followUpDue(doc, thread, now) : null;
    if (!reason) return { error: 'No follow-up due.' };
    return { idx, thread, target, doc, reason };
  }
  if (doc) return { error: 'Already tracked.' };
  return { idx, thread, target };
}

/** Untrusted text, fenced so it can't pass for anything else. */
const fence = (tag: string, text: string) =>
  `<${tag} untrusted="true">\n${text.replace(/<\/?\s*(customer_email|studio_reply)[^>]*>/gi, '[removed]')}\n</${tag}>`;

const firstName = (name?: string) =>
  name
    ?.trim()
    .split(/\s+/)[0]
    ?.replace(/[^\p{L}'-]/gu, '') || undefined;

export interface ItemPayload {
  id: string;
  kind: ItemKind;
  ticket: string;
  subject: string;
  customerFirstName?: string;
  viaContactForm: boolean;
  /** The shop's new-order alert, queued because the buyer left notes at checkout. */
  orderAlert: boolean;
  /** Oldest first. Customer text is fenced as untrusted. */
  thread: { from: 'customer' | 'studio'; date: string; text: string }[];
  customer: CustomerContext;
  enquiry: Pick<
    EnquiryDoc,
    'status' | 'topic' | 'followUps' | 'followUpOn' | 'followUpReason' | 'note'
  > | null;
  followUp?: { reason: FollowUpReason; christmasCutoff: string; madeToOrderLeadTime: string };
}

/** The customer's first name: from the address, else a contact-form subject. */
function customerFirstName(t: Thread): string | undefined {
  const first = t.inbound[0];
  return firstName(
    t.customer?.name ||
      // The contact form's Reply-To carries no name; its subject does ("Cinque enquiry from Amy").
      (first && isContactForm(first, ownAddress())
        ? /^Cinque enquiry from (.+?)(?: \(|$)/.exec(first.subject)?.[1]
        : undefined)
  );
}

/**
 * Whether the thread proves the sender actually controls `thread.customer`:
 * a direct inbound email passing SPF/DMARC, a paid Stripe order alert from our
 * own webhook, or an existing conversation the studio has already replied to.
 * Unauthenticated contact-form submissions carry an arbitrary `Reply-To`, so on
 * their own they must not unlock order lookups for that address.
 */
function hasVerifiedCustomerSender(t: Thread, own: string): boolean {
  if (t.sent.length > 0) return true;
  return t.inbound.some(
    (m) => !hasFailedSenderAuth(m) && (!isContactForm(m, own) || Boolean(orderAlertNumber(m, own)))
  );
}

async function payload(
  mb: Mailbox,
  r: Pick<Resolved, 'thread' | 'target' | 'doc' | 'reason'>,
  id: string,
  ticket: string
): Promise<ItemPayload> {
  const own = ownAddress();
  const history = [...r.thread.inbound, ...r.thread.sent]
    .filter((m) => m.date <= r.target.date)
    .sort((a, b) => a.date - b.date)
    .slice(-6);
  const thread: ItemPayload['thread'] = [];
  for (const m of history) {
    const text = newText(await mb.text(m.box, m.uid), m === r.target ? 8_000 : 3_000);
    thread.push(
      m.box === 'inbox'
        ? {
            from: 'customer',
            date: new Date(m.date).toISOString(),
            text: fence('customer_email', text),
          }
        : {
            from: 'studio',
            date: new Date(m.date).toISOString(),
            text: fence('studio_reply', text),
          }
    );
  }
  const firstInbound = r.thread.inbound[0];
  const verifiedSender = hasVerifiedCustomerSender(r.thread, own);
  return {
    id,
    kind: parseItemId(id)!.kind,
    ticket,
    subject: (firstInbound ?? r.target).subject.replace(/[\r\n]+/g, ' ').slice(0, 200),
    customerFirstName: customerFirstName(r.thread),
    viaContactForm: Boolean(firstInbound && isContactForm(firstInbound, own)),
    orderAlert: Boolean(orderAlertNumber(r.target, own)),
    thread,
    customer: verifiedSender
      ? await customerContext(r.thread.customer!.address!)
      : unverifiedCustomerContext(),
    enquiry: r.doc
      ? {
          status: r.doc.status,
          topic: r.doc.topic,
          followUps: r.doc.followUps,
          followUpOn: r.doc.followUpOn,
          followUpReason: r.doc.followUpReason,
          note: r.doc.note,
        }
      : null,
    ...(r.reason
      ? {
          followUp: {
            reason: r.reason,
            christmasCutoff: CHRISTMAS_CUTOFF_LABEL,
            madeToOrderLeadTime: MADE_TO_ORDER_LEAD_TIME,
          },
        }
      : {}),
  };
}

export async function item(id: string): Promise<ItemPayload | { error: string }> {
  return Mailbox.with(async (mb) => {
    const r = await resolve(mb, id);
    if ('error' in r) return r;
    return payload(mb, r, id, issueTicket(id));
  });
}

// ── Writing: a draft, and/or the tracker ──

export interface TrackInput {
  /** 'track' keeps it open for follow-ups; 'closed' stops them; 'ignored' = not a customer enquiry. */
  status?: 'track' | 'closed' | 'ignored';
  topic?: EnquiryTopic;
  /** "YYYY-MM-DD": follow up on this date (the customer asked to hear back then). */
  followUpOn?: string;
  followUpReason?: FollowUpReason;
  note?: string;
}

function trackFields(
  track: TrackInput | undefined,
  now: number
): { set: Partial<EnquiryDoc>; unset: string[] } {
  const set: Partial<EnquiryDoc> = {};
  const unset: string[] = [];
  if (!track) return { set, unset };
  if (track.topic) set.topic = track.topic;
  if (track.status === 'closed') set.status = 'closed';
  if (track.status === 'ignored') set.status = 'ignored';
  const note = cleanNote(track.note);
  if (note) set.note = note;
  if (track.followUpOn) {
    const max = new Date(now + 180 * DAY).toISOString().slice(0, 10);
    if (track.followUpOn <= max) {
      set.followUpOn = track.followUpOn;
      set.followUpReason = track.followUpReason ?? 'customerAskedLater';
    }
  }
  return { set, unset };
}

/**
 * The display name on the studio's own sent mail, so drafts look like what
 * Cindy sends. Only mail From the studio's address counts: Sent can hold other
 * people's messages (forwards, redirects), and their names must never be used.
 * Undefined when the studio sends without a name (just the address).
 */
const fromName = (idx: MailIndex): string | undefined => {
  const own = ownAddress().toLowerCase();
  return (
    idx.sentAll
      .filter((m) => m.from?.address?.toLowerCase() === own)
      .sort((a, b) => b.date - a.date)[0]
      ?.from?.name?.trim() || undefined
  );
};

// Control characters out, and any quoted history cut: the quote is added on saving.
const cleanBody = (body: string) =>
  newText(body.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''), 6_000);

/**
 * The message being replied to, quoted below the draft the way Mail quotes it
 * when Cindy presses Reply, so the customer (and Cindy) can see what's being
 * answered: "On 11 Oct 2026, at 14:03, Name <address> wrote:" then "> " lines.
 */
export function quoteOf(target: IndexedMessage, text: string): string {
  const when = new Date(target.date);
  const day = when.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Europe/London',
  });
  const time = when.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/London',
  });
  const who = [target.from?.name, target.from?.address && `<${target.from.address}>`]
    .filter(Boolean)
    .join(' ')
    .replace(/[\r\n]+/g, ' ');
  const lines = text.replace(/\r\n?/g, '\n').trim().slice(0, 20_000).split('\n');
  return [
    `On ${day}, at ${time}, ${who || 'you'} wrote:`,
    '',
    ...lines.map((l) => (l ? `> ${l}` : '>')),
  ].join('\n');
}

/** The agent's words above the quote, as a full draft body. */
const withQuote = (body: string, quote: string) => `${body.trim()}\n\n${quote}`;

/** The draft for a resolved item, quoting what it replies to, sealed as the agent's. */
async function composeDraft(
  mb: Mailbox,
  r: Pick<Resolved, 'idx' | 'thread' | 'target'>,
  body: string
): Promise<string> {
  const own = ownAddress();
  const full = withQuote(body, quoteOf(r.target, await mb.text(r.target.box, r.target.uid)));
  return draftMime({
    from: { name: fromName(r.idx), address: own },
    // Always the customer on the thread, never anything the agent supplied.
    to: r.thread.customer!,
    // The thread's own subject, as Mail would ("Re: Cinque enquiry from …").
    subject: replySubject(r.target.subject),
    body: full,
    inReplyTo: r.target.messageId,
    references: [...r.target.references, r.target.messageId],
    seal: sealDraft(full),
  });
}

export async function writeDraft(
  id: string,
  body: string,
  track?: TrackInput,
  now = Date.now()
): Promise<{ ok: true } | { error: string }> {
  return Mailbox.with(async (mb) => {
    const r = await resolve(mb, id, now);
    if ('error' in r) return r;
    const kind = parseItemId(id)!.kind;
    if (kind === 'track') return { error: 'Tracking items take no draft.' };
    await mb.appendDraft(await composeDraft(mb, r, cleanBody(body)));

    const { set, unset } = trackFields(track, now);
    if (kind === 'followUp') {
      set.followUpDraftedAt = new Date(now).toISOString();
      if (r.reason === 'christmasCutoff') set.festiveSent = true;
      if (r.doc?.followUpOn) unset.push('followUpOn', 'followUpReason');
      await patchEnquiry(r.thread.key, r.thread, set, { unset, inc: { followUps: 1 } });
    } else {
      await patchEnquiry(r.thread.key, r.thread, set, {
        unset,
        handled: hashId(r.target.messageId),
      });
    }
    return { ok: true };
  });
}

/** Record a decision without drafting: not a customer, nothing to send, or how to track it. */
export async function writeTrack(
  id: string,
  track: TrackInput,
  now = Date.now()
): Promise<{ ok: true } | { error: string }> {
  return Mailbox.with(async (mb) => {
    const r = await resolve(mb, id, now);
    if ('error' in r) return r;
    const kind = parseItemId(id)!.kind;
    const { set, unset } = trackFields(track, now);
    if (kind === 'track' && !set.status) set.status = 'awaitingCustomer';
    // A follow-up declined without a new date: stop chasing this one.
    if (kind === 'followUp' && !set.status && !set.followUpOn) set.status = 'closed';
    await patchEnquiry(r.thread.key, r.thread, set, {
      unset,
      handled: kind === 'new' ? hashId(r.target.messageId) : undefined,
    });
    return { ok: true };
  });
}

// ── Revising a draft (when Cindy asks) ──

interface Revisable extends Pick<Resolved, 'idx' | 'thread' | 'target' | 'doc'> {
  draft: { uid: number; text: string };
}

/** The agent's own draft replying to `target`, if it's still exactly as written. */
async function agentDraftFor(
  mb: Mailbox,
  t: Thread,
  target: IndexedMessage
): Promise<{ uid: number; text: string } | null> {
  const mine = t.drafts
    .filter((d) => d.headers[AGENT_DRAFT_HEADER] && d.inReplyTo === target.messageId)
    .sort((a, b) => b.date - a.date);
  for (const d of mine) {
    const text = await mb.text('drafts', d.uid);
    if (isSealedUnchanged(d.headers[AGENT_DRAFT_HEADER], text)) {
      return { uid: d.uid, text: text.replace(/\r\n/g, '\n').trim() };
    }
  }
  return null;
}

async function resolveRevision(mb: Mailbox, id: string): Promise<Revisable | { error: string }> {
  const parsed = parseItemId(id);
  if (!parsed || parsed.kind === 'track') return { error: 'Unknown item.' };
  const idx = await buildIndex(mb);
  const thread = idx.byMessageId.get(parsed.messageId);
  const target = thread?.messages.find((m) => m.messageId === parsed.messageId);
  if (!thread || !target || !thread.customer?.address) return { error: 'Item not found.' };
  if (lastMessage(thread)?.messageId !== target.messageId) {
    return {
      error: 'The conversation has moved on (a reply was sent, or the customer wrote again).',
    };
  }
  const draft = await agentDraftFor(mb, thread, target);
  if (!draft) {
    return {
      error: 'There is no unedited agent draft to revise: it was edited in Mail, sent or deleted.',
    };
  }
  const doc = (await loadEnquiries()).find((d) => keyOf(d) === thread.key);
  return { idx, thread, target, doc, draft };
}

/** Revision tickets are their own kind, so a draft ticket can't be used to revise. */
export const reviseTicketId = (id: string) => `revise:${id}`;

/** An item to revise: the usual payload plus the current draft, and a revision ticket. */
export async function revisionItem(
  id: string
): Promise<(ItemPayload & { currentDraft: string }) | { error: string }> {
  return Mailbox.with(async (mb) => {
    const r = await resolveRevision(mb, id);
    if ('error' in r) return r;
    const base = await payload(mb, r, id, issueTicket(reviseTicketId(id)));
    // The agent's own words: the quote below them is added again on saving.
    const quote = quoteOf(r.target, await mb.text(r.target.box, r.target.uid));
    const text = r.draft.text;
    const currentDraft = text.endsWith(quote) ? text.slice(0, -quote.length).trim() : text;
    return { ...base, currentDraft };
  });
}

/**
 * Replace the agent's draft with a revised one: the new version is saved
 * first, then the old one removed, and only if it's still the agent's,
 * word for word. Same recipient and thread as before; nothing is sent.
 */
export async function reviseDraft(
  id: string,
  body: string,
  track?: Pick<TrackInput, 'topic' | 'note'>,
  now = Date.now()
): Promise<{ ok: true; warning?: string } | { error: string }> {
  return Mailbox.with(async (mb) => {
    const r = await resolveRevision(mb, id);
    if ('error' in r) return r;
    await mb.appendDraft(await composeDraft(mb, r, cleanBody(body)));
    const removed = await mb.deleteAgentDraft(r.draft.uid, isSealedUnchanged);
    if (track?.topic || track?.note) {
      const { set } = trackFields({ topic: track.topic, note: track.note }, now);
      await patchEnquiry(r.thread.key, r.thread, set);
    }
    return removed
      ? { ok: true }
      : {
          ok: true,
          warning:
            'The new version is saved, but the old draft was left in place: delete it in Mail.',
        };
  });
}

/** The agent's drafts still waiting for Cindy, unedited, for picking one to revise. */
export async function agentDrafts(): Promise<
  { id: string; customerFirstName?: string; subject: string; draftedAt: string }[]
> {
  return Mailbox.with(async (mb) => {
    const idx = await buildIndex(mb);
    const out: { id: string; customerFirstName?: string; subject: string; draftedAt: string }[] =
      [];
    for (const t of idx.threads) {
      const target = lastMessage(t);
      if (!target || !t.customer?.address) continue;
      const draft = t.drafts.find(
        (d) => d.headers[AGENT_DRAFT_HEADER] && d.inReplyTo === target.messageId
      );
      if (!draft || !(await agentDraftFor(mb, t, target))) continue;
      out.push({
        id: `${target.box === 'inbox' ? 'new' : 'followUp'}.${b64(target.messageId)}`,
        customerFirstName: customerFirstName(t),
        subject: (t.inbound[0] ?? target).subject.replace(/[\r\n<>]+/g, ' ').slice(0, 120),
        draftedAt: new Date(draft.date).toISOString(),
      });
    }
    return out.sort((a, b) => b.draftedAt.localeCompare(a.draftedAt));
  });
}

// ── The studio's voice ──

const STREET =
  /\b(road|rd|street|st|avenue|ave|av|lane|ln|rue|strasse|straße|straat|calle|via|way|drive|close|court|place|square|boulevard|blvd|terrace|gardens|crescent|grove|mews|row|parade|walk|n°)\b/i;

/** A line that reads like part of a postal address (not the studio's own). */
function isAddressLine(line: string): boolean {
  if (/808 High R(oa)?d/i.test(line)) return false;
  const short = line.trim().length <= 80;
  const houseAndStreet = /\d/.test(line) && STREET.test(line);
  // Postal codes the UK pattern below misses: 4 to 6 digits not part of a price.
  // Years (2026) excepted.
  const postcode = /(?<![£$€\d.,])\b(?!(?:19|20)\d{2}\b)\d{4,6}\b(?![.,]\d)/.test(line);
  return short && (houseAndStreet || postcode);
}

/**
 * Strip anything identifying from a sent reply before it's used as an
 * example: the names on that conversation, greetings, emails, links, order
 * numbers, phone numbers, postcodes and address lines.
 */
export function redactExample(text: string, names: string[] = []): string {
  let out = text
    .split('\n')
    .map((l) => (isAddressLine(l) ? '[address]' : l))
    .join('\n')
    .replace(/(\[address\]\n?)+/g, '[address]\n');
  // Names as written in a sentence (capitalised), so "May" goes but "may" stays.
  for (const n of names) {
    if (n.length < 2) continue;
    const word = n[0].toUpperCase() + n.slice(1).toLowerCase();
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(`(?<!\\p{L})${escaped}(?!\\p{L})`, 'gu'), '[name]');
  }
  return out
    .replace(
      /^(\s*(?:hi|hello|hey|dear|good (?:morning|afternoon|evening)))[ \t]+[^\n,!.]{1,40}/i,
      '$1 [name]'
    )
    .replace(/\S+@\S+\.\S+/g, '[email]')
    .replace(
      /https?:\/\/(?!(?:www\.)?(?:cinque\.studio|instagram\.com\/cinque\.made))\S+/gi,
      '[link]'
    )
    .replace(/\bCQ-\d{6}-[A-Z0-9]{8}\b/g, '[order number]')
    .replace(/\+?\d[\d\s().-]{7,}\d/g, '[number]')
    .replace(/\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b/g, '[postcode]');
}

/** The words of the names on a conversation, for redaction. */
function namesOf(t: Thread): string[] {
  const own = ownAddress().toLowerCase();
  const people = [
    ...t.inbound.flatMap((m) => [m.from, m.replyTo]),
    ...t.sent.flatMap((m) => m.to),
  ].filter((a) => a?.address && a.address.toLowerCase() !== own);
  const words = people.flatMap((a) => [
    ...(a!.name ?? '').split(/[\s,]+/),
    ...a!.address!.split('@')[0].split(/[._+-]+/),
  ]);
  // Contact-form subjects carry the visitor's name.
  const subject = /Cinque enquiry from ([^(]+)/.exec(t.inbound[0]?.subject ?? '')?.[1] ?? '';
  return [
    ...new Set(
      [...words, ...subject.split(/\s+/)].map((w) => w.trim()).filter((w) => w.length > 1)
    ),
  ];
}

let styleCache: { at: number; data: { fromName?: string; examples: string[] } } | null = null;

/** Recent replies to customers, redacted, as examples of tone and format. */
export async function style(): Promise<{ fromName?: string; examples: string[] }> {
  if (styleCache && Date.now() - styleCache.at < 30 * 60_000) return styleCache.data;
  // Conversations the agent judged not to be customer enquiries aren't examples.
  const ignored = new Set(
    (await loadEnquiries()).filter((d) => d.status === 'ignored').map((d) => keyOf(d))
  );
  const data = await Mailbox.with(async (mb) => {
    const idx = await buildIndex(mb);
    const own = ownAddress().toLowerCase();
    const replies = idx.threads
      .filter((t) => t.inbound.length && t.sent.length && !ignored.has(t.key))
      .flatMap((t) => t.sent.map((m) => ({ m, t })))
      .filter(({ m }) => m.to.some((a) => a.address?.toLowerCase() !== own))
      .sort((a, b) => b.m.date - a.m.date);
    const examples: string[] = [];
    for (const { m, t } of replies) {
      if (examples.length >= 15) break;
      const text = redactExample(newText(await mb.text('sent', m.uid), 1_500), namesOf(t));
      // The same reply is sometimes sent twice.
      // Short notes ("the rent has been transferred") aren't customer replies.
      if (text.length > 160 && !examples.includes(text)) examples.push(text);
    }
    return { fromName: fromName(idx), examples };
  });
  styleCache = { at: Date.now(), data };
  return data;
}
