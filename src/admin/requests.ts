/** Labels for contact requests, shared by the admin's server pages and its browser code. */
import type { RequestState } from "@/server/contact/inbox";

export const REQUEST_STATE_LABEL: Record<RequestState, string> = { new: "New", read: "Read", archived: "Archived", spam: "Spam" };
