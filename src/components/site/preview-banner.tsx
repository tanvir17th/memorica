import { draftMode } from "next/headers";
import { PreviewExitForm } from "./preview-exit-form";

/** Shown only to an admin previewing drafts (Draft Mode); everyone else gets nothing. */
export async function PreviewBanner() {
  if (!(await draftMode()).isEnabled) return null;
  return (
    <div role="status" className="fixed inset-x-0 bottom-0 z-[90] flex flex-wrap items-center justify-center gap-3 bg-brand-ink px-4 py-3 text-sm text-white shadow-2xl">
      <span>
        <strong className="font-semibold">Preview mode</strong> — you are seeing unpublished drafts. Visitors don&apos;t see this.
      </span>
      <PreviewExitForm />
    </div>
  );
}
