/**
 * Sprint 5: editing content through the admin API, checked on the rendered
 * public pages. SRS TC-011, TC-012, TC-027, TC-028, TC-030 (link checks),
 * TC-031 and TC-032, plus drafts, pending edits, publish limits, reorder,
 * Trash and purge, chapters in use, site settings and fixed sets.
 */
import * as cheerio from "cheerio";
import { and, asc, count, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { encodeId } from "@/admin/routes";
import * as s from "@/db/schema";
import { loadContent } from "@/data/load";
import { renderPreview } from "@/server/content/preview";
import { renderHtml, type ViewKey } from "../db/render";
import { adminDatabase, fakeCloud, fakeRefresher, refreshCalls, signedIn, type AdminClient, type TestDb } from "./harness";

let t: TestDb;
let editor: AdminClient;
let editorEmail: string;
let owner: AdminClient;
let ownerId: string;

beforeAll(async () => {
  t = await adminDatabase("admin_content");
  fakeRefresher();
  fakeCloud();
  const e = await signedIn(t.db, "editor", "editor@example.com");
  editor = e.client;
  editorEmail = e.email;
  const o = await signedIn(t.db, "owner", "owner@example.com");
  owner = o.client;
  ownerId = o.id;
});
afterAll(() => t.close());

const page = async (key: ViewKey) => cheerio.load(renderHtml(key, await loadContent(t.db)));
const ifMatch = (v: number) => ({ "if-match": String(v) });
type Saved = { id: string; version: number; status: string };

async function createFaq(question: string, answer = "An answer long enough to read.") {
  const r = await editor.call<Saved>("POST", "content/faqs", { form: { question, answer } });
  expect(r.status, r.text).toBe(201);
  return r.body;
}

async function anImage(minWidth = 0) {
  const [m] = await t.db.select().from(s.mediaAssets)
    .where(and(eq(s.mediaAssets.kind, "image"), sql`${s.mediaAssets.width} >= ${minWidth}`, sql`${s.mediaAssets.altText} <> ''`))
    .orderBy(asc(s.mediaAssets.createdAt)).limit(1);
  return m;
}

describe("drafts, publishing and pending edits (FR-110, FR-111, FR-130, BR-102)", () => {
  it("a new item is a draft and not on the site until published; publishing refreshes the pages", async () => {
    const faq = await createFaq("Do you travel for weddings outside Dhaka?");
    expect(faq.status).toBe("draft");
    expect((await page("index"))("body").text()).not.toContain("travel for weddings outside Dhaka");
    refreshCalls.length = 0;
    const pub = await editor.call<{ refreshed: boolean }>("POST", `content/faqs/${faq.id}/publish`, undefined, ifMatch(faq.version));
    expect(pub.status, pub.text).toBe(200);
    expect(pub.body.refreshed).toBe(true);
    expect(refreshCalls).toHaveLength(1);
    expect(refreshCalls[0]).toContain("/");
    expect((await page("index"))("body").text()).toContain("Do you travel for weddings outside Dhaka?");
  });

  it("editing a published item keeps the live version until the change is published", async () => {
    const faq = await createFaq("What is included in the basic package?");
    const v2 = (await editor.call<{ version: number }>("POST", `content/faqs/${faq.id}/publish`, undefined, ifMatch(faq.version))).body.version;
    const save = await editor.call<{ version: number; hasPending: boolean; status: string }>("PATCH", `content/faqs/${faq.id}`,
      { form: { question: "What does the basic package include?", answer: "An answer long enough to read." } }, ifMatch(v2));
    expect(save.status, save.text).toBe(200);
    expect(save.body).toMatchObject({ status: "published", hasPending: true });
    let html = (await page("index"))("body").text();
    expect(html).toContain("What is included in the basic package?");
    expect(html).not.toContain("What does the basic package include?");
    const item = await editor.call<{ form: { question: string }; hasPending: boolean }>("GET", `content/faqs/${faq.id}`);
    expect(item.body.form.question).toBe("What does the basic package include?");
    await editor.call("POST", `content/faqs/${faq.id}/publish`, undefined, ifMatch(save.body.version));
    html = (await page("index"))("body").text();
    expect(html).toContain("What does the basic package include?");
    expect(html).not.toContain("What is included in the basic package?");
  });

  it("unpublish and Trash take an item off the site; restore brings it back as a draft", async () => {
    const faq = await createFaq("Can we book a same-day edit?");
    let v = (await editor.call<{ version: number }>("POST", `content/faqs/${faq.id}/publish`, undefined, ifMatch(faq.version))).body.version;
    v = (await editor.call<{ version: number }>("POST", `content/faqs/${faq.id}/unpublish`, undefined, ifMatch(v))).body.version;
    expect((await page("index"))("body").text()).not.toContain("same-day edit");
    v = (await editor.call<{ version: number }>("POST", `content/faqs/${faq.id}/trash`, undefined, ifMatch(v))).body.version;
    const list = await editor.call<{ items: { id: string }[] }>("GET", "content/faqs?trash=1");
    expect(list.body.items.map((x) => x.id)).toContain(faq.id);
    const restored = await editor.call<{ version: number }>("POST", `content/faqs/${faq.id}/restore`, undefined, ifMatch(v));
    expect(restored.status).toBe(200);
    expect((await editor.call<{ status: string }>("GET", `content/faqs/${faq.id}`)).body.status).toBe("draft");
  });

  it("a change without the version it started from is refused (428)", async () => {
    const faq = await createFaq("Is a version required?");
    expect((await editor.call("PATCH", `content/faqs/${faq.id}`, { form: { question: "Changed?", answer: "An answer long enough to read." } })).status).toBe(428);
  });
});

describe("TC-011: invalid input gets field-level errors and nothing is saved", () => {
  it("duplicate slug, 2-character title and 400-character summary are all reported", async () => {
    const before = Number((await t.db.select({ n: count() }).from(s.events))[0].n);
    const [cat] = await t.db.select().from(s.categories).limit(1);
    const r = await editor.call<{ fields: Record<string, string> }>("POST", "content/events", { form: {
      title: "Hi", slug: "imrose-and-farsad", categoryId: cat.id, subEventId: null, eventDate: null, location: null, clientDisplayName: null,
      summary: "x".repeat(400), body: null, coverMediaId: null, coverAlt: null, seoTitle: null, seoDescription: null, ogMediaId: null,
      featuredHome: false, media: [],
    } });
    expect(r.status).toBe(422);
    expect(Object.keys(r.body.fields).sort()).toEqual(["slug", "summary", "title"]);
    expect(r.body.fields.slug).toMatch(/Another event/);
    expect(Number((await t.db.select({ n: count() }).from(s.events))[0].n)).toBe(before);
  });

  it("unknown fields and wrong types are refused", async () => {
    const r = await editor.call<{ fields: Record<string, string> }>("POST", "content/faqs", { form: { question: 7, answer: "x", extra: true } });
    expect(r.status).toBe(422);
    expect(r.body.fields).toHaveProperty("question");
  });
});

describe("TC-012: two editors save the same item", () => {
  it("the second save gets 409 with who saved, and can then overwrite on purpose", async () => {
    const faq = await createFaq("Who saves last?");
    const other = (await signedIn(t.db, "editor", "second-editor@example.com")).client;
    const a = await editor.call("PATCH", `content/faqs/${faq.id}`, { form: { question: "Editor one wins?", answer: "An answer long enough to read." } }, ifMatch(faq.version));
    expect(a.status).toBe(200);
    const b = await other.call<{ code: string; currentVersion: number; updatedBy: string }>("PATCH", `content/faqs/${faq.id}`,
      { form: { question: "Editor two wins?", answer: "An answer long enough to read." } }, ifMatch(faq.version));
    expect(b.status).toBe(409);
    expect(b.body).toMatchObject({ code: "conflict", currentVersion: faq.version + 1, updatedBy: editorEmail });
    const over = await other.call("PATCH", `content/faqs/${faq.id}`, { form: { question: "Editor two wins?", answer: "An answer long enough to read." } }, ifMatch(b.body.currentVersion));
    expect(over.status).toBe(200);
    expect((await editor.call<{ form: { question: string } }>("GET", `content/faqs/${faq.id}`)).body.form.question).toBe("Editor two wins?");
  });
});

describe("pictures: alt text, size, escaping and limits", () => {
  it("TC-028: publishing with a picture that has no alt text is blocked and lists it (BR-108)", async () => {
    const [noAlt] = await t.db.insert(s.mediaAssets).values({
      kind: "image", status: "ready", provider: "cloudinary", publicId: "memorica/site/uploads/no-alt-test", providerVersion: "1", format: "jpg",
      width: 2000, height: 1333, altText: "", isDecorative: false,
    }).returning();
    const created = await editor.call<Saved>("POST", "content/gallery?scope=photos", { form: { mediaId: noAlt.id, alt: null, caption: "", filterTags: ["wedding"] } });
    expect(created.status, created.text).toBe(201);
    const blocked = await editor.call<{ fields: Record<string, string>; problems: string[] }>("POST", `content/gallery/${created.body.id}/publish`, undefined, ifMatch(created.body.version));
    expect(blocked.status).toBe(422);
    expect(blocked.body.problems).toContain("Photo: alt text missing");
    expect(blocked.body.fields).toHaveProperty("alt");
    // Decorative here: allowed.
    const saved = await editor.call<{ version: number }>("PATCH", `content/gallery/${created.body.id}`, { form: { mediaId: noAlt.id, alt: "", caption: "", filterTags: ["wedding"] } }, ifMatch(created.body.version));
    const ok = await editor.call("POST", `content/gallery/${created.body.id}/publish`, undefined, ifMatch(saved.body.version));
    expect(ok.status, ok.text).toBe(200);
    // An uploaded picture is served resized and in modern formats (BR-111).
    const img = (await page("gallery"))(`img[src*="no-alt-test"]`);
    expect(img.attr("src")).toBe("https://res.cloudinary.com/test-cloud/image/upload/c_limit,w_1800,f_auto,q_auto/v1/memorica/site/uploads/no-alt-test.jpg");
    expect(img.attr("width")).toBe("1800");
    expect(img.attr("height")).toBe("1200");
  });

  it("TC-027: a caption with markup is shown as text, never run", async () => {
    const m = await anImage();
    const caption = `<img src=x onerror=alert(1)> & "quotes"`;
    const created = await editor.call<Saved>("POST", "content/gallery?scope=photos", { form: { mediaId: m.id, alt: null, caption, filterTags: [] } });
    await editor.call("POST", `content/gallery/${created.body.id}/publish`, undefined, ifMatch(created.body.version));
    const $ = await page("gallery");
    expect($("[onerror]")).toHaveLength(0);
    expect($('img[src="x"]')).toHaveLength(0);
    expect($(`[data-caption]`).filter((_, el) => $(el).attr("data-caption") === caption)).toHaveLength(1);
  });

  it("hero slides: at most 5 published, pictures at least 1800 px wide (FR-115)", async () => {
    const small = await anImage(0);
    expect(small.width!).toBeLessThan(1800);
    const created = await editor.call<Saved>("POST", "content/home?scope=hero_slide", { form: { mediaId: small.id, alt: null, caption: "Sixth slide" } });
    expect(created.status, created.text).toBe(201);
    const r = await editor.call<{ fields: Record<string, string>; problems: string[] }>("POST", `content/home/${created.body.id}/publish`, undefined, ifMatch(created.body.version));
    expect(r.status).toBe(422);
    expect(r.body.fields.mediaId).toMatch(/at least 1800 px/);
    expect(r.body.problems.join(" ")).toMatch(/already 5 published hero slides/);
    // A wide enough picture clears the size rule; the count rule still blocks.
    const [big] = await t.db.insert(s.mediaAssets).values({
      kind: "image", status: "ready", provider: "cloudinary", publicId: "memorica/site/uploads/wide-test", providerVersion: "1", format: "jpg",
      width: 2400, height: 1600, altText: "A wide test picture", isDecorative: false,
    }).returning();
    const saved = await editor.call<{ version: number }>("PATCH", `content/home/${created.body.id}`, { form: { mediaId: big.id, alt: null, caption: "Sixth slide" } }, ifMatch(created.body.version));
    expect(saved.status, saved.text).toBe(200);
    const again = await editor.call<{ fields: Record<string, string>; problems: string[] }>("POST", `content/home/${created.body.id}/publish`, undefined, ifMatch(saved.body.version));
    expect(again.status).toBe(422);
    expect(again.body.fields.mediaId).toBeUndefined();
    expect(again.body.problems.join(" ")).toMatch(/already 5 published hero slides/);
    const $ = await page("index");
    expect($(".hero-slide")).toHaveLength(5);
    expect($(".hero-slide").filter((_, el) => $(el).attr("data-caption") === "Sixth slide")).toHaveLength(0);
  });

  it("a file that isn't in the library (or is in Trash) can't be used", async () => {
    const r = await editor.call<{ fields: Record<string, string> }>("POST", "content/gallery?scope=photos", { form: { mediaId: "6f9619ff-8b86-4011-b42d-00cf4fc964ff", alt: null, caption: "", filterTags: [] } });
    expect(r.status).toBe(422);
    expect(r.body.fields.mediaId).toMatch(/not in the media library/);
  });
});

describe("TC-031: history (FR-133, BR-113, BR-114)", () => {
  it("restoring revision 1 makes a new draft from it; publishing shows it; history keeps everything", async () => {
    const faq = await createFaq("Revision one question?");
    let v = faq.version;
    for (const q of ["Revision two question?", "Revision three question?"]) {
      v = (await editor.call<{ version: number }>("PATCH", `content/faqs/${faq.id}`, { form: { question: q, answer: "An answer long enough to read." } }, ifMatch(v))).body.version;
    }
    const revs = await editor.call<{ revisions: { id: number; version: number; action: string; changed: string[]; by: string }[] }>("GET", `content/faqs/${faq.id}/revisions`);
    expect(revs.body.revisions.map((r) => r.action)).toEqual(["save", "save", "create"]);
    expect(revs.body.revisions[0].changed).toEqual(["Question"]);
    expect(revs.body.revisions[0].by).toBe(editorEmail);
    const first = revs.body.revisions.find((r) => r.version === 1)!;
    const restored = await editor.call<{ version: number }>("POST", `content/faqs/${faq.id}/revisions/${first.id}/restore`, undefined, ifMatch(v));
    expect(restored.status, restored.text).toBe(200);
    const item = await editor.call<{ form: { question: string }; status: string }>("GET", `content/faqs/${faq.id}`);
    expect(item.body).toMatchObject({ status: "draft", form: { question: "Revision one question?" } });
    expect((await page("index"))("body").text()).not.toContain("Revision one question?");
    await editor.call("POST", `content/faqs/${faq.id}/publish`, undefined, ifMatch(restored.body.version));
    const text = (await page("index"))("body").text();
    expect(text).toContain("Revision one question?");
    expect(text).not.toContain("Revision three question?");
    const after = await editor.call<{ revisions: { action: string }[] }>("GET", `content/faqs/${faq.id}/revisions`);
    expect(after.body.revisions.map((r) => r.action)).toEqual(["publish", "rollback", "save", "save", "create"]);
  });
});

describe("preview links (FR-131, SEC-119; TC-030 at the link level)", () => {
  it("a link shows the saved draft on the real page; tampered, withdrawn or expired links show nothing", async () => {
    const faq = await createFaq("Only visible in the preview?");
    const r = await editor.call<{ url: string; pages: string[] }>("POST", `content/faqs/${faq.id}/preview`);
    expect(r.status, r.text).toBe(201);
    expect(r.body.url).toMatch(/^\/preview\/[0-9a-f-]{36}_[A-Za-z0-9_-]{40,}$/);
    expect(r.body.url).not.toContain("studio-test-path-x7");
    const token = r.body.url.split("/").pop()!;
    const shown = await renderPreview(t.db, token, null);
    expect(shown && shown.ok && shown.page).toBe("index");
    expect(JSON.stringify(shown && shown.ok ? shown.props : null)).toContain("Only visible in the preview?");
    // Nothing was saved by rendering it.
    expect((await page("index"))("body").text()).not.toContain("Only visible in the preview?");
    expect((await editor.call<{ status: string }>("GET", `content/faqs/${faq.id}`)).body.status).toBe("draft");

    const tampered = token.slice(0, -2) + (token.endsWith("AA") ? "BB" : "AA");
    expect(await renderPreview(t.db, tampered, null)).toBeNull();
    const [id] = token.split("_");
    await t.db.update(s.previewTokens).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(s.previewTokens.id, id));
    expect(await renderPreview(t.db, token, null)).toBeNull();
    await t.db.update(s.previewTokens).set({ expiresAt: new Date(Date.now() + 60_000) }).where(eq(s.previewTokens.id, id));
    expect(await renderPreview(t.db, token, null)).not.toBeNull();
    expect((await editor.call<{ withdrawn: number }>("DELETE", `content/faqs/${faq.id}/preview`)).body.withdrawn).toBe(1);
    expect(await renderPreview(t.db, token, null)).toBeNull();
  });

  it("kinds that aren't on the site yet have no preview", async () => {
    const [ev] = await t.db.select().from(s.events).limit(1);
    expect((await editor.call("POST", `content/events/${ev.id}/preview`)).status).toBe(409);
  });
});

describe("order (FR-112)", () => {
  it("needs the complete list, then applies at once and is audited", async () => {
    const list = await editor.call<{ items: { id: string; status: string }[] }>("GET", "content/faqs");
    const ids = list.body.items.map((x) => x.id);
    expect((await editor.call("PUT", "order/faqs", { ids: ids.slice(1) })).status).toBe(422);
    expect((await editor.call("PUT", "order/faqs", { ids: [...ids.slice(1), "999999"] })).status).toBe(422);
    const reversed = [...ids].reverse();
    const r = await editor.call("PUT", "order/faqs", { ids: reversed });
    expect(r.status, r.text).toBe(200);
    const after = await editor.call<{ items: { id: string }[] }>("GET", "content/faqs");
    expect(after.body.items.map((x) => x.id)).toEqual(reversed);
    const [entry] = await t.db.select().from(s.auditLog).where(eq(s.auditLog.action, "content.reorder")).orderBy(sql`id desc`).limit(1);
    expect((entry.details as { order: string[] }).order).toEqual(reversed);
  });
});

describe("Owner-only kinds, fixed sets and settings", () => {
  it("a chapter still used by events can't go to Trash (FR-114 AC2)", async () => {
    const [ev] = await t.db.select().from(s.events).limit(1);
    const [cat] = await t.db.select().from(s.categories).where(eq(s.categories.id, ev.categoryId));
    const r = await owner.call<{ code: string }>("POST", `content/chapters/${cat.id}/trash`, undefined, ifMatch(cat.version));
    expect(r.status).toBe(409);
    expect(r.body.code).toBe("in_use");
  });

  it("site settings are live when saved, checked like a publish, and can't be published or trashed", async () => {
    const [row] = await t.db.select().from(s.siteSettings).where(eq(s.siteSettings.key, "footer"));
    const bad = await owner.call("PATCH", "content/settings/footer", { form: { quote: "", quoteBy: "Memorica" } }, ifMatch(row.version));
    expect(bad.status).toBe(422);
    const ok = await owner.call("PATCH", "content/settings/footer", { form: { quote: "Moments, kept beautifully.", quoteBy: "Memorica" } }, ifMatch(row.version));
    expect(ok.status, ok.text).toBe(200);
    expect((await page("about"))("footer").text()).toContain("Moments, kept beautifully.");
    expect((await owner.call("POST", "content/settings/footer/publish", undefined, ifMatch(row.version + 1))).status).toBe(405);
  });

  it("page pictures can be changed but not added or removed", async () => {
    const [slot] = await t.db.select().from(s.mediaSlots).limit(1);
    expect((await editor.call("POST", "content/slots", { form: { mediaId: slot.mediaId, alt: null } })).status).toBe(405);
    expect((await editor.call("POST", `content/slots/${encodeId(slot.key)}/trash`, undefined, ifMatch(slot.version))).status).toBe(405);
    const got = await editor.call<{ id: string }>("GET", `content/slots/${encodeId(slot.key)}`);
    expect(got.status).toBe(200);
    expect(got.body.id).toBe(slot.key);
  });
});

describe("TC-032 and purge: one audit entry per action", () => {
  it("login, publish, purge and role change each leave exactly one entry; entries can't be changed", async () => {
    const one = (action: string, targetId: string) =>
      t.db.select({ n: count() }).from(s.auditLog).where(and(eq(s.auditLog.action, action), eq(s.auditLog.targetId, targetId))).then((r) => Number(r[0].n));
    const temp = await signedIn(t.db, "editor", "audited@example.com");
    expect(await one("auth.login", temp.id)).toBe(1);

    const faq = await createFaq("Will this be purged?");
    const pub = await editor.call<{ version: number }>("POST", `content/faqs/${faq.id}/publish`, undefined, ifMatch(faq.version));
    expect(await one("content.publish", faq.id)).toBe(1);
    const trashed = await editor.call<{ version: number }>("POST", `content/faqs/${faq.id}/trash`, undefined, ifMatch(pub.body.version));
    expect(trashed.status).toBe(200);
    expect((await owner.call("DELETE", `content/faqs/${faq.id}`, { confirm: "wrong title" })).status).toBe(422);
    const purged = await owner.call("DELETE", `content/faqs/${faq.id}`, { confirm: "Will this be purged?" });
    expect(purged.status, purged.text).toBe(200);
    expect(await one("content.purge", faq.id)).toBe(1);
    expect(await t.db.select().from(s.revisions).where(and(eq(s.revisions.entityType, "faqs"), eq(s.revisions.entityId, faq.id)))).toHaveLength(0);

    expect((await owner.call("POST", `users/${temp.id}/role`, { role: "owner" })).status).toBe(200);
    expect(await one("user.role_change", temp.id)).toBe(1);

    await expect(t.db.execute(sql`update audit_log set action = 'x' where target_id = ${faq.id}`)).rejects.toThrow();
    expect(ownerId).toBeTruthy();
  });
});
