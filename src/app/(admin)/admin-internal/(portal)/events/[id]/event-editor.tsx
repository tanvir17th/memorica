"use client";

import { startTransition, useState, useTransition, type ComponentProps } from "react";
import { Card, FormMessage } from "@/components/admin/ui";
import { discardChanges, restoreRevision, undoLastPublish, type ActionResult } from "../actions";
import { EventForm } from "./event-form";
import { EventMediaManager } from "./event-media";

type Revision = { id: string; reason: "publish" | "publish_changes" | "restore"; when: string; by: string | null; title: string; path: string; mediaCount: number };

const REASONS = { publish: "Published", publish_changes: "Changes published", restore: "Restored" } as const;

/**
 * The event editor: form, media and history. Restoring or discarding replaces the content
 * underneath the form, so those remount the form and media list with the new values.
 */
export function EventEditor({ media, revisions, ...form }: Omit<ComponentProps<typeof EventForm>, "onDiscard" | "busy"> & {
  media: ComponentProps<typeof EventMediaManager>["media"];
  revisions: Revision[];
}) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<ActionResult>({});
  const [busy, start] = useTransition();
  const live = form.event.status === "published";
  const eventId = form.event.id;

  const run = (action: () => Promise<ActionResult>) =>
    start(async () => {
      const r = await action();
      // Still a transition after the await, so it commits with the refreshed page data
      // (the action calls refresh()) instead of remounting with the old values first.
      startTransition(() => {
        setResult(r);
        if (r.success) setVersion((v) => v + 1);
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

  return (
    <>
      <FormMessage state={result} />
      <EventForm key={`form-${version}`} {...form} busy={busy} onDiscard={() => confirm("Discard all pending changes? The live page is not affected.") && run(() => discardChanges(eventId))} />
      <EventMediaManager key={`media-${version}`} eventId={eventId} media={media} live={live} />

      <Card className="mt-6" title="History" description={revisions.length ? "Each time this event went live. Restore loads a version for review; nothing changes on the site until you publish." : undefined}>
        {revisions.length === 0 ? (
          <p className="text-sm text-slate-500">
            {live
              ? "No versions recorded yet (this event went live before history existed). When you next publish changes, the current live version is saved first, so it can be undone."
              : "No versions yet. One is recorded every time the event goes live."}
          </p>
        ) : (
          <>
            {live && revisions.length > 1 && (
              <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 px-4 py-3 text-sm">
                <span className="text-slate-600">Made a mistake in the last publish?</span>
                <button
                  type="button"
                  disabled={busy || !!form.pending}
                  title={form.pending ? "Publish or discard your pending changes first." : undefined}
                  onClick={() => confirm("Put the previous version back on the live page now?") && run(() => undoLastPublish(eventId))}
                  className="admin-btn-secondary min-h-9 px-3 text-sm"
                >
                  Undo last publish
                </button>
              </div>
            )}
            <ol className="divide-y divide-slate-100">
              {revisions.map((r, i) => (
                <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-800">
                      {REASONS[r.reason]} <span className="font-normal text-slate-500">· {r.when}{r.by ? ` · ${r.by}` : ""}</span>
                      {i === 0 && live && <span className="ml-2 rounded bg-green-50 px-1.5 py-0.5 text-[11px] font-medium text-green-700">Live now</span>}
                    </p>
                    <p className="truncate text-slate-500">
                      {r.title} · <span className="font-mono text-xs">{r.path}</span> · {r.mediaCount} photo{r.mediaCount === 1 ? "" : "s"}/video{r.mediaCount === 1 ? "" : "s"}
                    </p>
                  </div>
                  {!(i === 0 && live && !form.pending) && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        (live ? !form.pending || confirm("This replaces your current pending changes. Continue?") : confirm("Replace this draft's content with this version?")) && run(() => restoreRevision(eventId, r.id))
                      }
                      className="text-sm font-medium text-brand-violet hover:underline disabled:opacity-50"
                    >
                      Restore
                    </button>
                  )}
                </li>
              ))}
            </ol>
          </>
        )}
      </Card>
    </>
  );
}
