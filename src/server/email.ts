/**
 * Sending email through Resend's HTTP API (Sprint 6), without an SDK:
 * POST /emails with the API key as a bearer token, a User-Agent (Resend
 * refuses requests without one) and an Idempotency-Key, so a retry after a
 * lost answer never sends the same email twice (Resend keeps keys 24 hours).
 *
 * Settings (names only; values live in .env.local or the Vercel project):
 * - RESEND_API_KEY: without it nothing is sent and emails wait in the Outbox;
 * - EMAIL_FROM: sender, default "Memorica <hello@memorica.events>" (its domain
 *   must be verified in Resend before visitors can be emailed);
 * - CONTACT_TO_EMAIL: where booking requests go, default hello@memorica.events;
 * - RESEND_API_URL: tests only (a local stand-in).
 */
import { ConfigError } from "./env";

export type EmailSettings = { apiKey: string; from: string; contactTo: string; apiBase: string };

const ADDRESS = /^[^\s@<>,;"()\\]+@[^\s@<>,;"()\\]+\.[^\s@<>,;"()\\]+$/;
export const isPlainAddress = (v: string) => v.length <= 254 && ADDRESS.test(v);

/** The defaults are the addresses the site already shows publicly. */
export const DEFAULT_FROM = "Memorica <hello@memorica.events>";
export const DEFAULT_CONTACT_TO = "hello@memorica.events";

export function contactTo(env: Record<string, string | undefined> = process.env): string {
  const v = env.CONTACT_TO_EMAIL?.trim() || DEFAULT_CONTACT_TO;
  if (!isPlainAddress(v)) throw new ConfigError("CONTACT_TO_EMAIL must be one email address (see .env.example)");
  return v;
}

/** null when sending isn't set up (no RESEND_API_KEY). */
export function emailSettings(env: Record<string, string | undefined> = process.env): EmailSettings | null {
  const apiKey = env.RESEND_API_KEY?.trim() ?? "";
  if (!apiKey) return null;
  const from = env.EMAIL_FROM?.trim() || DEFAULT_FROM;
  const m = from.match(/^(?:[^<>"\r\n]{1,80}\s)?<([^<>]+)>$/) ?? [from, from];
  if (!isPlainAddress(m[1])) throw new ConfigError('EMAIL_FROM must be an address or "Name <address>" (see .env.example)');
  let apiBase = "https://api.resend.com";
  const override = env.RESEND_API_URL?.trim();
  if (override) {
    const u = new URL(override);
    if (u.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(u.hostname)) throw new ConfigError("RESEND_API_URL must use https");
    apiBase = override.replace(/\/+$/, "");
  }
  return { apiKey, from, contactTo: contactTo(env), apiBase };
}

export type Mail = { to: string; subject: string; text: string; html?: string; replyTo?: string | null; tag: string };

export class MailError extends Error {
  constructor(message: string, readonly status: number | null, readonly retryable: boolean) {
    super(message);
  }
}

/** Sends one email. Throws MailError; `retryable` says whether trying again later can help. */
export async function sendMail(cfg: EmailSettings, mail: Mail, idempotencyKey: string): Promise<{ id: string }> {
  let res: Response;
  try {
    res = await fetch(`${cfg.apiBase}/emails`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${cfg.apiKey}`,
        "content-type": "application/json",
        "user-agent": "memorica-site/1.0",
        "idempotency-key": idempotencyKey.slice(0, 256),
      },
      body: JSON.stringify({
        from: cfg.from,
        to: [mail.to],
        subject: mail.subject,
        text: mail.text,
        ...(mail.html ? { html: mail.html } : {}),
        ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
        tags: [{ name: "kind", value: mail.tag.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 256) }],
      }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (e) {
    const why = e instanceof Error && e.name === "TimeoutError" ? "Resend didn't answer in time" : "Couldn't reach Resend";
    throw new MailError(why, null, true);
  }
  const text = await res.text().catch(() => "");
  let body: { id?: unknown; message?: unknown; name?: unknown } = {};
  try {
    body = JSON.parse(text);
  } catch {
    // Not JSON: keep the status only.
  }
  if (res.ok && typeof body.id === "string") return { id: body.id };
  const name = typeof body.name === "string" ? body.name : "";
  const message = typeof body.message === "string" ? body.message.replaceAll(cfg.apiKey, "[key]").slice(0, 300) : `HTTP ${res.status}`;
  const retryable = res.status === 429 || res.status >= 500 || name === "concurrent_idempotent_requests" || (res.ok && !body.id);
  throw new MailError(`Resend ${res.status}${name ? ` ${name}` : ""}: ${message}`, res.status, retryable);
}
