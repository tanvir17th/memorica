"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { inquiries } from "@/db/schema";
import { requireAdminAction } from "@/lib/admin/auth";
import { adminBase } from "@/lib/admin/config";
import { emailConfigured, notifyOwner } from "@/lib/inquiries/notify";

export type InquiryFormState = { error?: string; success?: string; fieldErrors?: Record<string, string> };

const uuid = z.string().uuid();
const STATUSES = ["new", "contacted", "closed", "spam"] as const;

const updateSchema = z.object({
  status: z.enum(STATUSES),
  adminNotes: z.string().trim().max(5000, "Keep notes under 5000 characters.").transform((v) => v || null),
});

export async function updateInquiry(id: string, _prev: InquiryFormState, formData: FormData): Promise<InquiryFormState> {
  await requireAdminAction();
  uuid.parse(id);
  const parsed = updateSchema.safeParse({ status: formData.get("status"), adminNotes: String(formData.get("adminNotes") ?? "") });
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: Object.fromEntries(parsed.error.issues.map((i) => [i.path.join("."), i.message])) };
  const [row] = await db.update(inquiries).set(parsed.data).where(eq(inquiries.id, id)).returning({ id: inquiries.id });
  if (!row) return { error: "This inquiry no longer exists." };
  refresh();
  return { success: "Saved." };
}

export async function setInquiryStatus(id: string, status: (typeof STATUSES)[number]) {
  await requireAdminAction();
  uuid.parse(id);
  await db.update(inquiries).set({ status: z.enum(STATUSES).parse(status) }).where(eq(inquiries.id, id));
  refresh();
}

/** Permanently removes an inquiry, e.g. when the visitor asks for their data to be deleted. */
export async function deleteInquiry(id: string) {
  await requireAdminAction();
  uuid.parse(id);
  await db.delete(inquiries).where(eq(inquiries.id, id));
  redirect(`${adminBase()}/inquiries`);
}

export async function resendNotification(id: string): Promise<{ error?: string; success?: string }> {
  await requireAdminAction();
  uuid.parse(id);
  if (!emailConfigured()) return { error: "Email is not set up yet: add RESEND_API_KEY and INQUIRY_EMAIL_TO." };
  const r = await notifyOwner(id);
  refresh();
  return r.sent ? { success: "Notification email sent." } : { error: `Not sent: ${r.error}` };
}
