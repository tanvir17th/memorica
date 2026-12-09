import { eq } from "drizzle-orm";
import { draftMode } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { eventCards, eventCategories } from "@/db/schema";
import { getDraft } from "@/lib/admin/event-content";
import { isStaticPageKey } from "@/lib/admin/cms";
import { getSession } from "@/lib/admin/session";

const PAGE_PATHS = { home: "/", events: "/events", services: "/services", gallery: "/gallery", journey: "/journey", about: "/about", contact: "/contact" } as const;

/**
 * Opens a public page in Draft Mode (FR-11 live preview), so drafts render for this browser only.
 * Admin-only: the target comes from the database, never from the URL, so this cannot be
 * used as an open redirect.
 *   ?event=<id> | ?category=<slug> | ?page=<home|events|…|gallery>
 */
export async function GET(request: Request) {
  if (!(await getSession())) notFound();
  const params = new URL(request.url).searchParams;
  let target: string | null = null;

  const eventId = params.get("event");
  const categorySlug = params.get("category");
  const page = params.get("page");

  if (eventId && /^[0-9a-f-]{36}$/.test(eventId)) {
    const [row] = await db
      .select({ slug: eventCards.slug, category: eventCategories.slug })
      .from(eventCards)
      .innerJoin(eventCategories, eq(eventCards.categoryId, eventCategories.id))
      .where(eq(eventCards.id, eventId));
    // Pending changes may move the event: preview it at the address it will have.
    const draft = row && (await getDraft(eventId));
    const [moved] = draft ? await db.select({ slug: eventCategories.slug }).from(eventCategories).where(eq(eventCategories.id, draft.snapshot.event.categoryId)) : [];
    if (draft && moved) target = `/events/${moved.slug}/${draft.snapshot.event.slug}`;
    else if (row) target = `/events/${row.category}/${row.slug}`;
  } else if (categorySlug) {
    const [row] = await db.select({ slug: eventCategories.slug }).from(eventCategories).where(eq(eventCategories.slug, categorySlug));
    if (row) target = `/events/${row.slug}`;
  } else if (page && isStaticPageKey(page)) {
    target = PAGE_PATHS[page];
  }
  if (!target) notFound();

  (await draftMode()).enable();
  redirect(target);
}
