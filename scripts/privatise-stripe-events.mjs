/**
 * One-off migration: move stripeEvent ledger records from a bare Stripe event
 * id (`evt_…`, world-readable in the public dataset) to `stripeEvent.evt_…`,
 * which Sanity serves only with a token.
 *
 *   node scripts/privatise-stripe-events.mjs          # report what would change
 *   node scripts/privatise-stripe-events.mjs --apply  # move them
 *
 * Run after the webhook that writes dotted ids is deployed. Each record is
 * copied then deleted in one transaction. The webhook checks both ids, so a
 * Stripe retry of an old event is still recognised either way.
 * Idempotent: once moved, nothing matches. Reads credentials from .env.local.
 */
import fs from 'node:fs';
import { createClient } from '@sanity/client';

const envText = fs.readFileSync(new URL('../.env.local', import.meta.url), 'utf8');
for (const line of envText.split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].trim();
}

const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production';
const token = process.env.SANITY_API_WRITE_TOKEN;
if (!projectId || !token) {
  console.error('Missing NEXT_PUBLIC_SANITY_PROJECT_ID or SANITY_API_WRITE_TOKEN in .env.local');
  process.exit(1);
}

const client = createClient({ projectId, dataset, apiVersion: '2024-10-01', token, useCdn: false });
const PREFIX = 'stripeEvent.';
const apply = process.argv.includes('--apply');

const docs = (await client.fetch('*[_type == "stripeEvent"]')).filter((d) => !d._id.includes('.'));
console.log(`${docs.length} stripeEvent record(s) with a public id.`);
if (!apply || docs.length === 0) {
  if (docs.length) console.log('Dry run. Re-run with --apply to move them.');
  process.exit(0);
}

for (let i = 0; i < docs.length; i += 50) {
  const tx = client.transaction();
  for (const { _id, _rev, _createdAt, _updatedAt, ...rest } of docs.slice(i, i + 50)) {
    tx.createIfNotExists({ ...rest, _id: `${PREFIX}${_id}` }).delete(_id);
  }
  await tx.commit();
  console.log(`moved ${Math.min(i + 50, docs.length)}/${docs.length}`);
}
