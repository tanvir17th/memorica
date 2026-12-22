/** What the editor pages load on the server before showing the form. */
import { mediaIdsOf, type FormValue } from "@/admin/fields";
import { fieldsFor, type ContentType } from "@/admin/types";
import { db } from "@/db/client";
import type { Role } from "@/server/auth/session";
import { refOptions } from "@/server/content/tables";
import { mediaByIds } from "@/server/media/library";
import { can } from "@/server/rbac";

export async function editorData(type: ContentType, scope: string | null, form: FormValue | null, role: Role) {
  const ids = form ? mediaIdsOf(fieldsFor(type, scope), form) : [];
  const [refs, media] = await Promise.all([refOptions(db), mediaByIds(db, ids)]);
  return {
    refs,
    media: Object.fromEntries(media.map((m) => [m.id, m])),
    canPublish: can(role, type.permission === "content.edit" ? "content.publish" : type.permission),
    canPurge: can(role, "content.purge") && (type.permission === "content.edit" || role === "owner"),
  };
}
