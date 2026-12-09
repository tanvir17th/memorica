"use server";

import { z } from "zod";
import { requireAdminAction } from "@/lib/admin/auth";
import { listMedia, registerUpload, signUpload, type AdminMedia } from "@/lib/admin/cms";

export async function getUploadSignature() {
  await requireAdminAction();
  return signUpload();
}

const registerSchema = z.object({
  publicId: z.string().min(1).max(255),
  resourceType: z.enum(["image", "video"]),
  filename: z.string().max(255).nullable(),
});

export async function registerUploadedFile(input: z.infer<typeof registerSchema>): Promise<AdminMedia> {
  await requireAdminAction();
  const { publicId, resourceType, filename } = registerSchema.parse(input);
  return registerUpload(publicId, resourceType, filename);
}

const listSchema = z.object({ type: z.enum(["image", "video"]).optional(), before: z.string().datetime().optional() });

export async function browseMedia(input: z.infer<typeof listSchema>) {
  await requireAdminAction();
  return listMedia(listSchema.parse(input));
}
