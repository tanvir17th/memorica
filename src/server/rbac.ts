/**
 * Who may do what (SRS §2.3, SEC-105). Checked on the server for every admin
 * request; anything not listed is denied. Hiding a button is never the control.
 *
 * Decisions on the SRS's open points (OQ-104), see docs/DECISIONS.md:
 * Editors may publish; chapters (categories) and site-wide settings are
 * Owner-only, like users, purge and the audit log. Contact requests (Sprint 6):
 * Owners and Editors read and handle them; only Owners delete one for good.
 */
import type { Role } from "./auth/session";

export type Permission =
  | "account.self"      // own session, own password
  | "content.edit"      // create, edit, reorder, preview, trash, restore, revisions
  | "content.publish"   // publish and unpublish
  | "content.purge"     // delete from Trash for good
  | "chapters.manage"   // categories with their sub-events and services (FR-114)
  | "settings.manage"   // contact details, footer, page titles and descriptions
  | "media.edit"        // upload, replace, alt text and captions, trash, restore
  | "media.purge"
  | "users.manage"
  | "audit.read"
  | "outbox.read"       // the Outbox, and sending its emails now or again
  | "site.refresh"
  | "requests.read"     // contact form requests (Sprint 6)
  | "requests.manage"   // mark read/archived/spam, send their emails again
  | "requests.delete";  // delete a request for good

const EDITOR: Permission[] = ["account.self", "content.edit", "content.publish", "media.edit", "site.refresh", "requests.read", "requests.manage"];
const OWNER: Permission[] = [...EDITOR, "content.purge", "chapters.manage", "settings.manage", "media.purge", "users.manage", "audit.read", "outbox.read", "requests.delete"];

const MATRIX: Record<Role, ReadonlySet<Permission>> = { owner: new Set(OWNER), editor: new Set(EDITOR) };

export const can = (role: Role | null | undefined, permission: Permission) => !!role && MATRIX[role]?.has(permission) === true;
