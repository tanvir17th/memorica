"use server";

import { after } from "next/server";
import { z } from "zod";
import { siteConfig } from "@/config/site";
import { fieldErrorsOf, inquirySchema, type InquiryResult } from "@/lib/inquiry-schema";
import { notifyOwner } from "@/lib/inquiries/notify";
import { purgeOldSpam, rateLimited, saveInquiry, spamReason } from "@/lib/inquiries/submit";
import { requestMeta } from "@/lib/request";

const signalsSchema = z.object({
  /** The hidden field; people never see it, bots fill it in. */
  honeypot: z.string().max(500).catch(""),
  /** Milliseconds between the form appearing and being sent. */
  elapsedMs: z.number().catch(0),
  /** Same-site page the visitor came from, e.g. "/events/wedding". */
  source: z
    .string()
    .max(255)
    .regex(/^\/[\w\-/.?=&%]*$/)
    .nullable()
    .catch(null),
});

/**
 * FR-7: validates on the server (never trust the browser), applies the spam checks (D-30),
 * saves the inquiry and then emails the owner after the response (D-31).
 */
export async function submitInquiry(input: unknown, signals: unknown): Promise<InquiryResult> {
  const parsed = inquirySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Please correct the highlighted fields.", fieldErrors: fieldErrorsOf(parsed.error) };
  }
  const data = parsed.data;
  const { honeypot, elapsedMs, source } = signalsSchema.parse(signals ?? {});
  const meta = await requestMeta();

  if (await rateLimited(meta.ipHash, data.email)) {
    return {
      ok: false,
      message: `We've already received several requests from you today. Please email us at ${siteConfig.contact.email} and we'll reply within 24 hours.`,
    };
  }

  const reason = spamReason(data, { honeypot, elapsedMs });
  const { id, duplicate } = await saveInquiry(data, { ...meta, sourcePath: source, spamReason: reason });

  if (!duplicate && !reason) after(() => notifyOwner(id).then(() => undefined));
  after(purgeOldSpam);

  // Flagged submissions get the same answer, so bots learn nothing from the response.
  return { ok: true };
}
