import "server-only";

import { notFound, redirect } from "next/navigation";
import { adminBase } from "./config";
import { getSession } from "./session";

/** For admin pages: without a session, go to the sign-in page (the secret path itself is the gate). */
export async function requireAdminPage() {
  const session = await getSession();
  if (!session) redirect(`${adminBase()}/login`);
  return session;
}

/**
 * For Server Functions. They can be invoked by POSTing to any route, so each one checks
 * the session itself rather than trusting the proxy or the page (D-16: answer with 404, not 401).
 */
export async function requireAdminAction() {
  const session = await getSession();
  if (!session) notFound();
  return session;
}
