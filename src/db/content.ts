/**
 * Shapes of the JSON stored in `content_items.data` (per collection) and in
 * `site_settings.value` (per key). Public pages validate everything they read
 * against these, so bad data fails the build (or keeps the last good page
 * during a refresh) instead of rendering a broken page. The admin forms in
 * Sprint 5 reuse the same schemas.
 */
import { z } from "zod";

const text = z.string().min(1);
const figure = z.object({ value: z.number().int().nonnegative(), suffix: z.string(), label: text });
const titled = z.object({ title: text, text: text });

export const collections = {
  "home.hero_stats": z.object({
    value: z.number().int().nonnegative(), suffix: z.string(),
    /** Lines separated by "\n" (rendered with <br>). */
    label: text, cta: text, href: text,
  }),
  "home.manifesto_signs": titled,
  "home.duo": z.object({ href: text, label: text, title: text, text: text, points: z.array(text), linkLabel: text }),
  "home.why_figures": figure,
  "home.reasons": titled,
  "home.process": titled,
  "services.switch": z.object({ href: z.enum(["#social", "#events"]), title: text, text: text }),
  "about.figures": figure,
  "about.values": z.object({ title: text, text: text, icon: z.enum(["spark", "diamond", "heart"]) }),
  "contact.promises": z.object({ text: text }),
} as const;

export type Collection = keyof typeof collections;
export type CollectionData<C extends Collection> = z.infer<(typeof collections)[C]>;

export const settings = {
  contact: z.object({
    email: z.email(),
    phones: z.array(z.object({ display: text, tel: z.string().regex(/^\+?[0-9]{6,15}$/) })).min(1),
    /** Lines of the full postal address. */
    address: z.array(text).min(1),
    addressShort: text,
    instagram: z.object({ url: z.url(), handle: text }),
    facebook: z.object({ url: z.url(), label: text }),
  }),
  footer: z.object({ quote: text, quoteBy: text }),
  page_meta: z.record(
    z.enum(["index", "events", "services", "gallery", "journey", "about", "contact", "404"]),
    z.object({ title: text, description: z.string(), ogImage: z.string() }),
  ),
} as const;

export type SettingKey = keyof typeof settings;
export type SettingValue<K extends SettingKey> = z.infer<(typeof settings)[K]>;
export type ContactSettings = SettingValue<"contact">;
export type PageKey = keyof SettingValue<"page_meta">;
