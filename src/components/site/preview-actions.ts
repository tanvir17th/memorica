"use server";

import { draftMode } from "next/headers";
import { redirect } from "next/navigation";

/** Leaves Draft Mode and reloads the same public page, now as visitors see it. */
export async function exitPreview(formData: FormData) {
  (await draftMode()).disable();
  const path = String(formData.get("path") ?? "/");
  // Only same-site paths: never an open redirect.
  redirect(path.startsWith("/") && !path.startsWith("//") ? path : "/");
}
