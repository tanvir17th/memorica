/**
 * The contact form's fixed choices, shared by the page (src/views/contact.tsx)
 * and the server that checks submissions (src/server/contact), so the two
 * can't drift apart.
 */

/** Event Type options after the published categories' types (BR-120, as legacy). */
export const FIXED_EVENT_TYPES = ["Social Media Marketing", "Other"] as const;

/** "Best time to call" options, as legacy. */
export const BEST_TIMES = ["Morning (9am–12pm)", "Afternoon (12pm–4pm)", "Evening (4pm–7pm)", "Flexible"] as const;
