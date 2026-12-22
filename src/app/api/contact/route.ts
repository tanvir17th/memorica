/**
 * POST /api/contact: the contact form's backend (Sprint 6). The handler is
 * src/server/contact/http.ts. Other methods get 405 from Next.js (only POST
 * is exported).
 */
import { db } from "@/db/client";
import { contactPost } from "@/server/contact/http";

export const dynamic = "force-dynamic";

export function POST(req: Request) {
  return contactPost(req, db);
}
