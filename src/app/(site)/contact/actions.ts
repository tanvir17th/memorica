"use server";

import { fieldErrorsOf, inquirySchema, type InquiryResult } from "@/lib/inquiry-schema";

/**
 * Validates on the server (never trust the browser). Persisting to `inquiries`,
 * spam protection and the email notification are added in Phase 5; until then
 * a valid submission is reported as not yet accepted rather than faking success.
 */
export async function submitInquiry(input: unknown): Promise<InquiryResult> {
  const parsed = inquirySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Please correct the highlighted fields.", fieldErrors: fieldErrorsOf(parsed.error) };
  }
  return {
    ok: false,
    message: "Online booking is being connected. Please email or call us directly in the meantime — we reply within 24 hours.",
  };
}
