import { z } from "zod";

/** Shared by the contact form (instant feedback) and the server action (authoritative). FR-7.1 / FR-7.2. */
export const MEETING_PREFERENCES = ["Morning (9am–12pm)", "Afternoon (12pm–4pm)", "Evening (4pm–7pm)", "Flexible"] as const;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Please keep this under ${max} characters`)
    .transform((v) => v || undefined)
    .optional();

export const inquirySchema = z
  .object({
    fullName: z.string().trim().min(2, "Please enter your name").max(150, "Please keep your name under 150 characters"),
    email: z.string().trim().toLowerCase().email("Please enter a valid email address").max(255),
    phone: z
      .string()
      .trim()
      .max(50)
      .refine((v) => !v || /^\+?[0-9][0-9\s().-]{6,}$/.test(v), "Please enter a valid phone number, e.g. +880 1XXX XXXXXX")
      .transform((v) => v || undefined)
      .optional(),
    /** A category slug, or "other". */
    eventType: z.string().min(1, "Please choose an event type"),
    eventTypeOther: optionalText(150),
    meetingPreference: z
      .union([z.enum(MEETING_PREFERENCES), z.literal("")])
      .transform((v) => v || undefined)
      .optional(),
    guestCount: z
      .union([z.literal(""), z.coerce.number().int("Whole numbers only").min(1, "At least 1 guest").max(100000, "That seems too many")])
      .transform((v) => (v === "" ? undefined : v))
      .optional(),
    targetDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Please choose your preferred event date")
      .refine((v) => v >= new Date().toISOString().slice(0, 10), "Please choose a date in the future"),
    companyWebsite: z
      .string()
      .trim()
      .max(255)
      .refine((v) => !v || /^https?:\/\/[^\s.]+\.[^\s]+$/i.test(v), "Please enter a full web address starting with https://")
      .transform((v) => v || undefined)
      .optional(),
    message: z.string().trim().min(10, "Please tell us a little about your event (at least 10 characters)").max(5000),
    consent: z.literal(true, { error: "Please accept the privacy policy so we can contact you" }),
  })
  .refine((d) => d.eventType !== "other" || !!d.eventTypeOther, {
    path: ["eventTypeOther"],
    message: "Please tell us what kind of event it is",
  });

export type InquiryInput = z.input<typeof inquirySchema>;
export type InquiryFieldErrors = Partial<Record<keyof InquiryInput, string>>;

export type InquiryResult =
  | { ok: true }
  | { ok: false; message: string; fieldErrors?: InquiryFieldErrors };

export function fieldErrorsOf(error: z.ZodError): InquiryFieldErrors {
  const out: InquiryFieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path[0] as keyof InquiryInput | undefined;
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}
