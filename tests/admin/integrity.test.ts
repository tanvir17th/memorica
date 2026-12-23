/**
 * Sprint 7: the daily site check (FR-127) and the scheduled jobs. Each case
 * changes the seeded database inside a transaction that is rolled back, with a
 * stand-in Cloudinary and stand-in answers from YouTube and Google Drive.
 */
import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as s from "@/db/schema";
import type { Database } from "@/server/db";
import { checkIntegrity, INTEGRITY_ACTION, latestIntegrity, problemCount, videoStatus, type IntegrityReport } from "@/server/integrity";
import { dailyJob, emailJob } from "@/server/jobs";
import { adminDatabase, FakeCloud, type TestDb } from "./harness";

let t: TestDb;
beforeAll(async () => {
  t = await adminDatabase("admin_integrity");
});
afterAll(() => t.close());

const ROLLBACK = new Error("rollback");
/** Runs `fn` in a transaction and undoes everything afterwards. */
async function rolledBack<T>(fn: (tx: Database) => Promise<T>): Promise<T> {
  let out: T | undefined;
  await t.db.transaction(async (tx) => {
    out = await fn(tx as unknown as Database);
    throw ROLLBACK;
  }).catch((e) => {
    if (e !== ROLLBACK) throw e;
  });
  return out as T;
}

/** YouTube's oEmbed and Google Drive, answering from a table: id -> status (and redirect). */
function web(answers: Record<string, number | [number, string]>, calls: string[] = []): typeof fetch {
  return (async (input: string | URL | Request) => {
    const url = String(input);
    calls.push(url);
    const id = /\/file\/d\/([^/]+)\/preview/.exec(url)?.[1] ?? new URL(url).searchParams.get("url")?.split("v=")[1] ?? "";
    const a = answers[decodeURIComponent(id)] ?? 200;
    const [status, location] = Array.isArray(a) ? a : [a, ""];
    if (status === 0) throw new TypeError("fetch failed");
    return new Response(status === 200 ? "{}" : "", { status, headers: location ? { location } : {} });
  }) as typeof fetch;
}

const asset = (over: Partial<typeof s.mediaAssets.$inferInsert>) =>
  ({ kind: "image", provider: "cloudinary", status: "ready", format: "webp", providerVersion: "1700000001", ...over }) as typeof s.mediaAssets.$inferInsert;

async function addAsset(tx: Database, over: Partial<typeof s.mediaAssets.$inferInsert>): Promise<string> {
  const [row] = await tx.insert(s.mediaAssets).values(asset(over)).returning({ id: s.mediaAssets.id });
  return row.id;
}

describe("the site check", () => {
  it("finds nothing wrong on the seeded site, and checks each film once", async () => {
    const calls: string[] = [];
    const films = await t.db.select().from(s.mediaAssets).where(eq(s.mediaAssets.kind, "external_video"));
    const r = await checkIntegrity(t.db, { cloud: () => new FakeCloud(), fetch: web({}, calls) });
    expect(problemCount(r)).toBe(0);
    expect(r).toMatchObject({ broken: [], failed: [], missing: [], deadVideos: [], skipped: [], oldTrash: { items: 0, files: 0 } });
    expect(r.files).toBe((await t.db.select().from(s.mediaAssets)).length);
    expect(calls).toHaveLength(films.length);
    expect(calls.every((u) => u.startsWith("https://drive.google.com/file/d/") && u.endsWith("/preview"))).toBe(true);
  });

  it("reports files nothing uses, and leaves them alone", async () => {
    const r = await rolledBack(async (tx) => {
      const id = await addAsset(tx, { publicId: "memorica/site/uploads/spare", originalName: "spare.jpg" });
      const fake = new FakeCloud();
      fake.put("image", "memorica/site/uploads/spare", { format: "webp" });
      const report = await checkIntegrity(tx, { cloud: () => fake, fetch: web({}) });
      expect((await tx.select().from(s.mediaAssets).where(eq(s.mediaAssets.id, id))).length).toBe(1);
      return report;
    });
    expect(r.unused.map((u) => u.name)).toContain("spare.jpg");
    expect(r.missing).toEqual([]);
    expect(problemCount(r)).toBe(0);
  });

  it("reports files Cloudinary no longer has: the whole file, or some of its sizes", async () => {
    const r = await rolledBack(async (tx) => {
      await addAsset(tx, { publicId: "memorica/site/img/gone", originalName: "gone.webp" });
      await addAsset(tx, {
        publicId: "memorica/site/img/half", originalName: "half.webp",
        variants: { 2560: { publicId: "memorica/site/img/xl/half", version: "1", format: "webp" } },
      });
      await addAsset(tx, { kind: "video", format: "mp4", publicId: "memorica/site/video/clip", originalName: "clip.mp4" });
      const fake = new FakeCloud();
      fake.put("image", "memorica/site/img/half", { format: "webp" });
      fake.put("video", "memorica/site/video/clip", { format: "mp4" });
      return checkIntegrity(tx, { cloud: () => fake, fetch: web({}) });
    });
    expect(r.missing.map((m) => [m.name, m.detail]).sort()).toEqual([
      ["gone.webp", "file missing on Cloudinary"],
      ["half.webp", "1 of 2 sizes missing on Cloudinary"],
    ]);
    expect(r.totals.missing).toBe(2);
  });

  it("notes when Cloudinary can't be asked, instead of reporting every file missing", async () => {
    const broken = new FakeCloud();
    broken.list = async () => {
      throw new Error("Cloudinary list image memorica/site/: HTTP 401");
    };
    const r = await rolledBack(async (tx) => {
      await addAsset(tx, { publicId: "memorica/site/img/any" });
      return checkIntegrity(tx, { cloud: () => broken, fetch: web({}) });
    });
    expect(r.missing).toEqual([]);
    expect(r.skipped).toEqual(["Cloudinary files: Cloudinary list image memorica/site/: HTTP 401"]);
  });

  it("reports content pointing at a file in Trash, failed, or missing, with the content's state", async () => {
    const r = await rolledBack(async (tx) => {
      const trashed = await addAsset(tx, { publicId: "memorica/site/img/old", status: "trashed", deletedAt: new Date() });
      const failed = await addAsset(tx, { publicId: "memorica/site/img/bad", status: "failed", failureReason: "not a picture" });
      const [home] = await tx.select().from(s.homeItems).where(eq(s.homeItems.status, "published")).limit(1);
      await tx.update(s.homeItems).set({ mediaId: trashed }).where(eq(s.homeItems.id, home.id));
      const [photo] = await tx.select().from(s.galleryItems).where(and(eq(s.galleryItems.status, "published"), eq(s.galleryItems.tab, "photos"))).limit(1);
      await tx.update(s.galleryItems).set({ pending: { mediaId: randomUUID() } }).where(eq(s.galleryItems.id, photo.id));
      const [service] = await tx.select().from(s.services).where(eq(s.services.status, "published")).limit(1);
      await tx.update(s.services).set({ status: "draft", previewMediaId: failed }).where(eq(s.services.id, service.id));
      const report = await checkIntegrity(tx, { cloud: () => new FakeCloud(), fetch: web({}) });
      return { report, home: String(home.id), photo: String(photo.id), service: String(service.id) };
    });
    const brief = r.report.broken.map((b) => [b.type, b.id, b.state, b.problem]);
    expect(brief).toContainEqual(["home", r.home, "published", "in Trash"]);
    expect(brief).toContainEqual(["gallery", r.photo, "pending", "missing"]);
    expect(brief).toContainEqual(["services", r.service, "draft", "failed"]);
    expect(r.report.totals.broken).toBe(3);
    expect(r.report.failed.map((f) => f.detail)).toEqual(["not a picture"]);
  });

  it("reports uploads that never finished, after 2 hours only", async () => {
    const now = new Date();
    const r = await rolledBack(async (tx) => {
      await addAsset(tx, { publicId: "memorica/site/uploads/stuck", originalName: "stuck.mov", status: "processing", createdAt: new Date(now.getTime() - 3 * 3600_000) });
      await addAsset(tx, { publicId: "memorica/site/uploads/fresh", originalName: "fresh.mov", status: "processing", createdAt: new Date(now.getTime() - 10 * 60_000) });
      return checkIntegrity(tx, { now, cloud: () => new FakeCloud(), fetch: web({}) });
    });
    expect(r.failed).toEqual([expect.objectContaining({ name: "stuck.mov", detail: "still processing after 2 hours" })]);
  });

  it("reports films that no longer play; a film it can't reach is noted, not reported", async () => {
    const films = await t.db.select().from(s.mediaAssets).where(eq(s.mediaAssets.provider, "gdrive"));
    expect(films.length).toBeGreaterThanOrEqual(3);
    const [removed, privateOne, unreachable] = films.map((f) => f.publicId!);
    const r = await rolledBack(async (tx) => {
      await addAsset(tx, { kind: "external_video", provider: "youtube", publicId: "abcdefghijk", format: null, providerVersion: null });
      return checkIntegrity(tx, {
        cloud: () => new FakeCloud(),
        fetch: web({ [removed]: 404, [privateOne]: [302, "https://accounts.google.com/ServiceLogin?continue=x"], [unreachable]: 0, abcdefghijk: 401 }),
      });
    });
    expect(r.deadVideos.map((d) => d.detail).sort()).toEqual(["not shared", "removed", "removed or private"]);
    expect(r.skipped).toHaveLength(1);
    expect(r.skipped[0]).toMatch(/couldn't be checked$/);
  });

  it("counts what has been in Trash for over 30 days, and deletes nothing", async () => {
    const now = new Date();
    const old = new Date(now.getTime() - 40 * 86_400_000);
    const r = await rolledBack(async (tx) => {
      const [faq] = await tx.select().from(s.faqs).limit(1);
      await tx.update(s.faqs).set({ status: "trashed", deletedAt: old }).where(eq(s.faqs.id, faq.id));
      const [recent] = await tx.select().from(s.faqs).where(eq(s.faqs.status, "published")).limit(1);
      await tx.update(s.faqs).set({ status: "trashed", deletedAt: now }).where(eq(s.faqs.id, recent.id));
      await addAsset(tx, { publicId: "memorica/site/img/binned", status: "trashed", deletedAt: old });
      const report = await checkIntegrity(tx, { now, cloud: () => new FakeCloud(), fetch: web({}) });
      expect((await tx.select().from(s.faqs).where(eq(s.faqs.id, faq.id))).length).toBe(1);
      return report;
    });
    expect(r.oldTrash).toEqual({ items: 1, files: 1 });
  });

  it("tells network trouble apart from a missing film", async () => {
    expect(await videoStatus("youtube", "x", web({ x: 0 }))).toBe("unknown");
    expect(await videoStatus("youtube", "x", web({ x: 500 }))).toBe("unknown");
    expect(await videoStatus("youtube", "x", web({ x: 404 }))).toBe("removed or private");
    expect(await videoStatus("gdrive", "x", web({ x: 200 }))).toBe("ok");
    expect(await videoStatus("gdrive", "x", web({ x: [302, "https://example.com/elsewhere"] }))).toBe("unknown");
    expect(await videoStatus("vimeo", "x", web({}))).toBe("unknown");
  });
});

describe("the scheduled jobs", () => {
  it("daily: removes expired sessions and preview links, then records the check for the overview", async () => {
    const now = new Date();
    const [faq] = await t.db.select().from(s.faqs).limit(1);
    const [expired, current] = await t.db.insert(s.previewTokens).values([
      { entityType: "faqs", entityId: String(faq.id), entityVersion: 1, expiresAt: new Date(now.getTime() - 2 * 86_400_000) },
      { entityType: "faqs", entityId: String(faq.id), entityVersion: 1, expiresAt: new Date(now.getTime() + 86_400_000) },
    ]).returning({ id: s.previewTokens.id });
    const before = await latestIntegrity(t.db);

    const out = await dailyJob(t.db, { now, cloud: () => new FakeCloud(), fetch: web({}) });

    expect(out).toMatchObject({ previewLinksRemoved: 1, problems: 0, skipped: 0 });
    const left = (await t.db.select({ id: s.previewTokens.id }).from(s.previewTokens)).map((x) => x.id);
    expect(left).toContain(current.id);
    expect(left).not.toContain(expired.id);
    const latest = (await latestIntegrity(t.db)) as IntegrityReport;
    expect(latest.at).toBe(now.toISOString());
    expect(latest.at).not.toBe(before?.at);
    const [entry] = await t.db.select().from(s.auditLog).where(eq(s.auditLog.action, INTEGRITY_ACTION)).orderBy(sql`id desc`).limit(1);
    expect(entry).toMatchObject({ actorUserId: null, actorEmail: null, ip: null, targetType: "site", targetId: "site" });
  });

  it("email: without a Resend key nothing is sent and nothing changes", async () => {
    expect(await emailJob(t.db)).toEqual({ skipped: "email sending isn't set up (RESEND_API_KEY)" });
  });
});
