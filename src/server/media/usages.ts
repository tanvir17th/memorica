/**
 * Where each file is used (BR-105, FR-123, FR-125): every content table's
 * media columns, the unpublished edits waiting in `pending`, child rows
 * (sub-events, event pictures), video thumbnails, and the revisions kept as
 * history. One SQL query, so the media library and the delete check stay
 * fast whatever the number of tables.
 *
 * `state` of a use:
 * - published / draft / unpublished: the item's own state (live columns);
 * - pending: an edit of a published item that isn't published yet;
 * - trashed: the item is in Trash;
 * - revision: only the kept history refers to it.
 * A file in use by anything but Trash and history can't go to Trash; a file
 * used by anything at all can't be purged.
 */
import { sql, type SQL } from "drizzle-orm";
import { contentType } from "@/admin/types";
import type { FormValue } from "@/admin/fields";
import type { Db } from "../db";
import { adapterFor } from "../content/tables";

type Source = {
  type: string;
  table: string;
  /** Live columns that hold a media id. */
  columns: string[];
  /** Keys of `pending` that hold a media id. */
  pendingKeys: string[];
  /** Lists in `pending` whose items hold a media id: [list, key]. */
  pendingLists?: [string, string][];
};

const SOURCES: Source[] = [
  { type: "home", table: "home_items", columns: ["media_id"], pendingKeys: ["mediaId"] },
  { type: "chapters", table: "categories", columns: ["media_id", "sub_media_id", "drawer_media_id"], pendingKeys: ["mediaId", "subMediaId", "drawerMediaId"], pendingLists: [["subs", "mediaId"]] },
  { type: "gallery", table: "gallery_items", columns: ["media_id", "poster_media_id"], pendingKeys: ["mediaId", "posterMediaId"] },
  { type: "services", table: "services", columns: ["preview_media_id"], pendingKeys: ["previewMediaId"] },
  { type: "journey", table: "journey_entries", columns: ["media_id"], pendingKeys: ["mediaId"] },
  { type: "reviews", table: "testimonials", columns: ["media_id"], pendingKeys: ["mediaId"] },
  { type: "blocks", table: "content_items", columns: ["media_id"], pendingKeys: ["mediaId"] },
  { type: "events", table: "events", columns: ["cover_media_id", "og_media_id"], pendingKeys: ["coverMediaId", "ogMediaId"], pendingLists: [["media", "mediaId"]] },
];

function refsSql(): string {
  const parts: string[] = [];
  for (const src of SOURCES) {
    for (const c of src.columns) {
      parts.push(`select ${c}::text as media_id, '${src.type}' as entity_type, id::text as entity_id, status::text as state from ${src.table} where ${c} is not null`);
    }
    for (const k of src.pendingKeys) {
      parts.push(`select pending->>'${k}', '${src.type}', id::text, case when status = 'trashed' then 'trashed' else 'pending' end from ${src.table} where pending is not null and jsonb_typeof(pending->'${k}') = 'string'`);
    }
    for (const [list, k] of src.pendingLists ?? []) {
      parts.push(`select e->>'${k}', '${src.type}', t.id::text, case when t.status = 'trashed' then 'trashed' else 'pending' end from ${src.table} t
        cross join lateral jsonb_array_elements(case when jsonb_typeof(t.pending->'${list}') = 'array' then t.pending->'${list}' else '[]'::jsonb end) e
        where t.pending is not null and jsonb_typeof(e->'${k}') = 'string'`);
    }
  }
  parts.push(`select s.media_id::text, 'chapters', s.category_id::text, c.status::text from sub_events s join categories c on c.id = s.category_id where s.media_id is not null`);
  parts.push(`select m.media_id::text, 'events', m.event_id::text, e.status::text from event_media m join events e on e.id = m.event_id`);
  parts.push(`select media_id::text, 'slots', key, status::text from media_slots`);
  parts.push(`select pending->>'mediaId', 'slots', key, 'pending' from media_slots where pending is not null and jsonb_typeof(pending->'mediaId') = 'string'`);
  parts.push(`select poster_media_id::text, 'media', id::text, case when deleted_at is null then 'published' else 'trashed' end from media_assets where poster_media_id is not null`);
  parts.push(`select unnest(media_ids)::text, entity_type, entity_id, 'revision' from revisions`);
  return parts.join("\nunion all\n");
}

/** `with refs as (…)`: one row per (file, item, state). Built from constants only. */
export const REFS_CTE: SQL = sql.raw(`refs as (${refsSql()})`);

/** States that keep a file out of Trash. */
export const CURRENT_STATES = ["published", "draft", "unpublished", "pending"] as const;

export type Usage = { type: string; id: string; label: string; typeLabel: string; states: string[] };

/** Every use of one file, with the item's title (for the delete dialog and the file's page). */
export async function usagesOf(db: Db, mediaId: string): Promise<Usage[]> {
  const r = await db.execute(sql`with ${REFS_CTE} select entity_type, entity_id, array_agg(distinct state) as states
    from refs where media_id = ${mediaId} group by entity_type, entity_id order by entity_type, entity_id`);
  const rows = r.rows as { entity_type: string; entity_id: string; states: string[] }[];
  const out: Usage[] = [];
  for (const row of rows) {
    const states = [...row.states].sort();
    if (row.entity_type === "media") {
      out.push({ type: "media", id: row.entity_id, label: "Thumbnail of another video", typeLabel: "Media library", states });
      continue;
    }
    const a = adapterFor(row.entity_type);
    const type = contentType(row.entity_type);
    let label = `${type?.noun ?? row.entity_type} ${row.entity_id}`;
    if (a) {
      const item = await a.getRow(db, a.parseId(row.entity_id) ?? -1);
      if (item) {
        const form = (item.pending as FormValue | null) ?? (item as FormValue);
        label = a.type.title(form, a.scopeOf(item), a.idOf(item)) || label;
      } else {
        label = `${label} (deleted)`;
      }
    }
    out.push({ type: row.entity_type, id: row.entity_id, label, typeLabel: type?.label ?? row.entity_type, states });
  }
  return out;
}

export const blocksTrash = (u: Usage) => u.states.some((st) => (CURRENT_STATES as readonly string[]).includes(st));
