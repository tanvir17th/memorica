"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireAdminAction } from "@/lib/admin/auth";
import { deleteMedia, retryDeletionFailures, type DeleteResult } from "@/lib/admin/media-library";

export async function deleteMediaFiles(ids: string[]): Promise<DeleteResult> {
  await requireAdminAction();
  const result = await deleteMedia(z.array(z.string().uuid()).min(1).max(100).parse(ids));
  // Only unused files are deleted, so no public page changes: no cache tags to update.
  refresh();
  return result;
}

export async function retryCloudinaryDeletions(): Promise<number> {
  await requireAdminAction();
  const failing = await retryDeletionFailures();
  refresh();
  return failing;
}
