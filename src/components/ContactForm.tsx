'use client';

import { useState } from 'react';

type Status = 'idle' | 'sending' | 'sent' | 'error';

/** One Admin-defined field: its label, and grey example text inside the box. */
export interface ContactField {
  label: string;
  example?: string;
}

/** Shown on success when the Admin's Thank-you message is empty. */
const DEFAULT_THANK_YOU = 'Thank you — your message has been sent.';

/** Max extra fields sent; mirrors the API's limit. */
const MAX_FIELDS = 12;

/**
 * Public contact form → POST /api/contact → Postmark → cindy@cinque.studio.
 *
 * `fields` comes from Studio Page → Contact → "Contact form fields" in the
 * Admin: each item is an optional input with its label above and its example
 * as grey placeholder text; the answer is emailed under the same label.
 * `note` sits above them. `thankYou` (Admin → Studio Page → Contact) shows once
 * a message is sent.
 */
export default function ContactForm({
  note,
  fields = [],
  thankYou,
}: {
  note?: string;
  fields?: ContactField[];
  thankYou?: string;
}) {
  const extras = fields.slice(0, MAX_FIELDS);
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string>('');

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus('sending');
    setError('');

    const form = e.currentTarget;
    const data = new FormData(form);
    const payload = {
      name: String(data.get('name') ?? ''),
      email: String(data.get('email') ?? ''),
      phone: String(data.get('phone') ?? ''),
      country: String(data.get('country') ?? ''),
      details: extras
        .map(({ label }, i) => ({ label, value: String(data.get(`detail-${i}`) ?? '').trim() }))
        .filter((d) => d.value),
      message: String(data.get('message') ?? ''),
      company: String(data.get('company') ?? ''), // honeypot
    };

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setStatus('error');
        setError(json.error ?? 'Something went wrong.');
        return;
      }
      setStatus('sent');
      form.reset();
    } catch {
      setStatus('error');
      setError('Network error. Please try again.');
    }
  }

  // Underline-style inputs (bottom border only), matching the Figma Contact form.
  const field =
    'w-full border-0 border-b border-oslo bg-transparent px-0 py-2 type-p1 outline-none focus:border-graphite';

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-[20px]">
      {/* Honeypot: visually hidden, off the tab order */}
      <div aria-hidden className="hidden">
        <label>
          Company
          <input type="text" name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <label className="flex flex-col gap-1">
        <span className="type-p1 text-graphite">Name*</span>
        <input type="text" name="name" required maxLength={120} className={field} />
      </label>

      <label className="flex flex-col gap-1">
        <span className="type-p1 text-graphite">Email*</span>
        <input type="email" name="email" required maxLength={200} className={field} />
      </label>

      <label className="flex flex-col gap-1">
        <span className="type-p1 text-graphite">
          Phone <span className="text-oslo">(optional)</span>
        </span>
        <input type="tel" name="phone" maxLength={40} className={field} />
      </label>

      {/* Asked up front so a bespoke or sizing enquiry doesn't need a second email. */}
      <label className="flex flex-col gap-1">
        <span className="type-p1 text-graphite">Country*</span>
        <input
          type="text"
          name="country"
          required
          maxLength={60}
          autoComplete="country-name"
          className={field}
        />
      </label>

      <label className="flex flex-col gap-1">
        <span className="type-p1 text-graphite">Message*</span>
        <textarea name="message" required maxLength={5000} rows={5} className={field} />
      </label>

      {/* The Admin's optional bespoke questions, under the message: the note
          flush, its questions set in slightly as a group of their own. */}
      {extras.length > 0 && (
        <div className="flex flex-col gap-[20px]">
          {note && (
            <p className="type-p1 whitespace-pre-line text-graphite">{note}</p>
          )}
          <div className="flex flex-col gap-[20px] pl-[16px]">

          {extras.map(({ label, example }, i) => {
            const id = `contact-detail-${i}`;
            const ring = /ring\s*size/i.test(label);
            return (
              <div key={id} className="flex flex-col gap-1">
                <label htmlFor={id} className="type-p1 text-graphite">
                  {label}
                </label>
                <input
                  id={id}
                  type="text"
                  name={`detail-${i}`}
                  maxLength={500}
                  placeholder={example}
                  aria-describedby={ring ? `${id}-hint` : undefined}
                  className={`${field} placeholder:text-oslo`}
                />
                {ring && (
                  <p id={`${id}-hint`} className="type-p2 text-oslo">
                    Not sure?{' '}
                    <a
                      href="/ring-size-chart"
                      target="_blank"
                      rel="noopener"
                      className="underline underline-offset-4 hover:text-redcurrent"
                    >
                      Ring size chart
                    </a>
                    , or just say so and we&rsquo;ll help you measure.
                  </p>
                )}
              </div>
            );
          })}
          </div>
        </div>
      )}

      {/* Announced to assistive tech: polite for success, assertive for error. */}
      <p role="status" aria-live="polite" className="type-p2 text-graphite empty:hidden">
        {status === 'sent'
          ? thankYou?.trim() || DEFAULT_THANK_YOU
          : ''}
      </p>
      {status === 'error' && (
        <p role="alert" className="type-p2 text-redcurrent">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={status === 'sending'}
        className="type-p1 min-h-[48px] self-start bg-graphite px-8 text-cararra transition-colors hover:bg-redcurrent disabled:bg-oslo"
      >
        {status === 'sending' ? 'Sending…' : 'Submit'}
      </button>
    </form>
  );
}
