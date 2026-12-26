import { useEffect } from 'react';
import {
  getDraftId,
  getPublishedId,
  useClient,
  useFormValue,
  type ArrayOfObjectsInputProps,
  type Reference,
} from 'sanity';

/**
 * A Home Page section list (LOOKBOOK, PRESS): the default sortable list of
 * references, kept in step with the documents it lists.
 *
 * On open it compares the published documents with the section's `seenField`
 * (a hidden list of every document this input has already offered) and writes
 * one patch:
 *   • a document it has never seen is added at the top — it is the newest;
 *   • one staff removed stays removed, because it is already seen;
 *   • references to deleted documents are dropped.
 * So a new drop or press entry is already listed the first time anyone opens
 * the Home Page, and taking one out hides it from the Home page for good.
 *
 * The seen list is a sibling field, so the patch goes to the document's draft
 * through Sanity's Actions API rather than this input's own onChange (which can
 * only touch its own path). If it fails, the list simply stays as it was and
 * the next open tries again.
 */

type Ref = Reference & { _key: string };

interface Options {
  /** Document type being listed, e.g. "drop". */
  type: string;
  /** GROQ ordering for newly offered documents, newest first. */
  order: string;
  orderField: string;
  seenField: string;
}

export function syncedOrderInput({ type, order, orderField, seenField }: Options) {
  const query = `*[_type == $type && !(_id in path("drafts.**"))] | order(${order})._id`;

  return function SyncedOrderInput(props: ArrayOfObjectsInputProps) {
    const { readOnly } = props;
    const value = props.value as Ref[] | undefined;
    const seen = useFormValue([seenField]) as string[] | undefined;
    const docId = getPublishedId(String(useFormValue(['_id']) ?? 'homePage'));
    // 2024-05-23 is the first version with actions; from 2025-02-19 queries
    // return something different by default.
    const client = useClient({ apiVersion: '2024-05-23' });

    useEffect(() => {
      if (readOnly) return;
      let cancelled = false;

      const sync = async () => {
        const ids = await client.fetch<string[]>(query, { type });
        if (cancelled) return;
        const current = value ?? [];
        const listed = new Set(current.map((r) => r._ref));
        const published = new Set(ids);

        // First run on a list staff already curated (before the seen field
        // existed): treat everything as seen rather than re-adding what they
        // left out. On an empty list, offer everything.
        const known = new Set(seen ?? (current.length ? ids : []));

        const added: Ref[] = ids
          .filter((id) => !listed.has(id) && !known.has(id))
          .map((id) => ({
            _type: 'reference',
            _ref: id,
            _key: crypto.randomUUID().replace(/-/g, '').slice(0, 12),
          }));
        const kept = current.filter((r) => published.has(r._ref));
        const seenChanged =
          !seen || ids.some((id) => !seen.includes(id)) || seen.some((id) => !published.has(id));

        if (added.length || kept.length !== current.length || seenChanged) {
          await client.action({
            actionType: 'sanity.action.document.edit',
            draftId: getDraftId(docId),
            publishedId: docId,
            patch: { set: { [orderField]: [...added, ...kept], [seenField]: ids } },
          });
        }
      };
      sync().catch((err) => console.error(`[studio] ${orderField} sync failed`, err));

      return () => {
        cancelled = true;
      };
      // Once per open: re-running on every edit would fight a drag in progress.
      // `readOnly` is here because the form can mount read-only while it loads;
      // without it the sync is skipped for that visit.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [client, readOnly]);

    return props.renderDefault(props);
  };
}
