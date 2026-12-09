import "server-only";

import { adminEnv } from "@/lib/env";

/** Public URL prefix of the portal, e.g. "/<ADMIN_PATH>". Only ever rendered into admin pages. */
export const adminBase = () => `/${adminEnv().ADMIN_PATH}`;

export { SESSION_COOKIE } from "./paths";
export const SECURE_COOKIES = process.env.NODE_ENV === "production";

/** Signed out after 2 h without activity, and at most 12 h after signing in. */
export const SESSION_IDLE_MS = 2 * 60 * 60 * 1000;
export const SESSION_ABSOLUTE_MS = 12 * 60 * 60 * 1000;
/** last_seen_at is written at most once a minute per session. */
export const SESSION_TOUCH_MS = 60 * 1000;

/** Admin timestamps are shown in the business's time zone. */
export const ADMIN_TIME_ZONE = "Asia/Dhaka";
