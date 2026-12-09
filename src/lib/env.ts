import { z } from "zod";

/**
 * Environment access, validated per concern so a script that only needs the
 * database does not fail because Cloudinary keys are absent (and vice versa).
 * Each getter throws a readable error naming the missing variables.
 */
function parse<T extends z.ZodType>(name: string, schema: T): z.infer<T> {
  const result = schema.safeParse(process.env);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid ${name} environment:\n${issues}\nSee .env.example.`);
  }
  return result.data;
}

const url = z.string().url();

export const dbEnv = () =>
  parse(
    "database",
    z.object({
      DATABASE_URL: url,
      /** Direct connection for migrations/scripts; falls back to DATABASE_URL. */
      DATABASE_URL_UNPOOLED: url.optional(),
    }),
  );

export const cloudinaryEnv = () =>
  parse(
    "Cloudinary",
    z.object({
      CLOUDINARY_CLOUD_NAME: z.string().min(1),
      CLOUDINARY_API_KEY: z.string().min(1),
      CLOUDINARY_API_SECRET: z.string().min(1),
    }),
  );

export const siteEnv = () =>
  parse(
    "site",
    z.object({
      NEXT_PUBLIC_SITE_URL: url.default("http://localhost:3000"),
    }),
  );

const RESERVED_ADMIN_PATHS = ["admin", "login", "dashboard", "wp-admin", "cms", "panel", "studio"];

export const adminEnv = () =>
  parse(
    "admin",
    z.object({
      ADMIN_PATH: z
        .string()
        .regex(/^[a-z0-9-]{12,64}$/, "lowercase letters, digits and hyphens, 12–64 chars")
        .refine((p) => !RESERVED_ADMIN_PATHS.includes(p), "must not be a guessable path")
        .refine((p) => p !== "m-studio-change-me", "replace the placeholder from .env.example"),
      IP_HASH_SECRET: z.string().min(32),
    }),
  );

export const ownerEnv = () =>
  parse(
    "owner account",
    z.object({
      OWNER_EMAIL: z.string().email(),
      OWNER_NAME: z.string().min(1).max(120),
      OWNER_PASSWORD: z.string().min(12, "use at least 12 characters"),
    }),
  );

/**
 * Inquiry notifications (Phase 5, D-31). Optional: without RESEND_API_KEY inquiries are
 * still saved and shown in the studio; the inbox says email is not set up.
 * Until a domain is verified in Resend, the sender must be onboarding@resend.dev and
 * Resend only delivers to the email address of the Resend account itself.
 */
export const inquiryEmailEnv = () =>
  parse(
    "inquiry email",
    z.object({
      RESEND_API_KEY: z
        .string()
        .startsWith("re_", "should start with re_")
        .optional()
        .or(z.literal("").transform(() => undefined)),
      INQUIRY_EMAIL_TO: z.string().email().optional().or(z.literal("").transform(() => undefined)),
      INQUIRY_EMAIL_FROM: z.string().min(3).default("Memorica Website <onboarding@resend.dev>"),
    }),
  );
