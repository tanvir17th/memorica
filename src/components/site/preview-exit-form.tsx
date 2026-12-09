"use client";

import { usePathname } from "next/navigation";
import { exitPreview } from "./preview-actions";

export function PreviewExitForm() {
  const pathname = usePathname();
  return (
    <form action={exitPreview}>
      <input type="hidden" name="path" value={pathname} />
      <button type="submit" className="rounded-full bg-white px-4 py-1.5 font-semibold text-brand-ink hover:bg-brand-lilac">
        Exit preview
      </button>
    </form>
  );
}
