/**
 * End-to-end check of migrations + seed + constraints against a throwaway
 * database on a *local* Postgres. Needs no Neon or Cloudinary credentials:
 * media_assets are stubbed with placeholder URLs.
 *
 *   VERIFY_DATABASE_URL=postgres://localhost:5432/postgres npm run db:verify-local
 */
import assert from "node:assert/strict";
import { count, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import * as tables from "@/db/schema";
import { seedDatabase } from "@/db/seed";
import { categorySeeds, gallerySeeds } from "@/db/seed-data";
import { LEGACY_ASSETS, legacyPublicId } from "@/lib/legacy-assets";
import { connect, run } from "./lib/db";

const { eventCards, eventCategories, eventMedia, galleryItems, mediaAssets, pageSeo, STATIC_PAGE_KEYS } = tables;

async function expectReject(label: string, fn: () => Promise<unknown>, pattern: RegExp) {
  try {
    await fn();
  } catch (err) {
    const e = err as { message?: string; cause?: { message?: string; constraint?: string } };
    const text = `${e.message ?? ""} ${e.cause?.message ?? ""} ${e.cause?.constraint ?? ""}`;
    assert.match(text, pattern, `${label}: rejected for the wrong reason: ${text}`);
    console.log(`  ✔ rejects ${label}`);
    return;
  }
  assert.fail(`${label}: expected the database to reject this`);
}

run(async () => {
  const adminUrl = process.env.VERIFY_DATABASE_URL;
  if (!adminUrl) throw new Error("Set VERIFY_DATABASE_URL to a local Postgres connection string.");
  const host = new URL(adminUrl).hostname;
  if (host !== "localhost" && host !== "127.0.0.1") throw new Error("verify-local only runs against localhost.");

  const dbName = `memorica_verify_${Date.now()}`;
  const admin = new Pool({ connectionString: adminUrl, max: 1 });
  await admin.query(`CREATE DATABASE ${dbName}`);
  const url = new URL(adminUrl);
  url.pathname = `/${dbName}`;
  const { db, pool, close } = connect(url.toString());

  try {
    console.log(`→ migrating ${dbName}`);
    await migrate(drizzle(pool), { migrationsFolder: "drizzle" });

    console.log("→ stubbing media_assets for every legacy image");
    await db.insert(mediaAssets).values(
      LEGACY_ASSETS.map((a) => ({
        cloudinaryPublicId: legacyPublicId(a),
        mediaType: "image" as const,
        secureUrl: `https://res.cloudinary.com/demo/image/upload/${legacyPublicId(a)}.png`,
        width: 1200,
        height: 800,
      })),
    );

    console.log("→ seed (first run)");
    const first = await seedDatabase(db, (m) => console.log(`    ${m}`));
    assert.equal(first.categoriesInserted, 8);
    assert.equal(first.spotlightEventCreated, true);
    assert.equal(first.galleryItemsInserted, gallerySeeds.length);
    assert.equal(first.pageSeoInserted, STATIC_PAGE_KEYS.length);

    console.log("→ seed (second run must change nothing)");
    const second = await seedDatabase(db, () => {});
    assert.deepEqual(second, { categoriesInserted: 0, spotlightEventCreated: false, galleryItemsInserted: 0, pageSeoInserted: 0 });

    const total = async (table: typeof eventCategories | typeof eventCards | typeof eventMedia | typeof galleryItems | typeof pageSeo) =>
      (await db.select({ n: count() }).from(table))[0]!.n;
    assert.equal(await total(eventCategories), 8);
    assert.equal(await total(eventCards), 1);
    assert.equal(await total(eventMedia), 5);
    assert.equal(await total(galleryItems), gallerySeeds.length);
    assert.equal(await total(pageSeo), STATIC_PAGE_KEYS.length);

    const order = await db.select({ slug: eventCategories.slug }).from(eventCategories).orderBy(eventCategories.displayOrder);
    assert.deepEqual(order.map((o) => o.slug), categorySeeds.map((c) => c.slug));
    console.log("  ✔ counts, ordering and idempotency");

    console.log("→ constraints");
    const [wedding] = await db.select().from(eventCategories).where(eq(eventCategories.slug, "wedding"));
    await expectReject("an invalid slug", () =>
      db.insert(eventCards).values({ categoryId: wedding!.id, title: "x", slug: "Bad Slug!" }), /slug_format/);
    await expectReject("a duplicate slug within a category", () =>
      db.insert(eventCards).values({ categoryId: wedding!.id, title: "x", slug: "signature-wedding-showcase" }), /category_slug_uq/);
    await expectReject("published without published_at", () =>
      db.insert(eventCards).values({ categoryId: wedding!.id, title: "x", slug: "x", status: "published" }), /published_at_set/);
    await expectReject("SEO row with two targets", () =>
      db.insert(pageSeo).values({ pageKey: "tmp", categoryId: wedding!.id }), /exactly_one_target/);
    await expectReject("SEO row with no target", () => db.insert(pageSeo).values({ metaTitle: "x" }), /exactly_one_target/);
    await expectReject("deleting a category that has events", () =>
      db.delete(eventCategories).where(eq(eventCategories.id, wedding!.id)), /foreign key|event_cards_category_id/);
    await expectReject("a case-insensitive duplicate admin email", async () => {
      await db.insert(tables.admins).values({ email: "Owner@Example.com", name: "a", passwordHash: "x" });
      await db.insert(tables.admins).values({ email: "owner@example.com", name: "b", passwordHash: "x" });
    }, /admins_email_lower_uq/);

    console.log("→ cascades");
    const [spotlight] = await db.select().from(eventCards).where(eq(eventCards.isWeddingSpotlight, true));
    await db.insert(pageSeo).values({ eventCardId: spotlight!.id, metaTitle: "Spotlight" });
    await db.delete(eventCards).where(eq(eventCards.id, spotlight!.id));
    assert.equal(await total(eventMedia), 0, "event_media should cascade");
    assert.equal((await db.select({ n: count() }).from(pageSeo).where(sql`${pageSeo.eventCardId} IS NOT NULL`))[0]!.n, 0);
    console.log("  ✔ deleting an event removes its media links and SEO row");

    console.log(`\n✔ verify-local passed`);
  } finally {
    await close();
    await admin.query(`DROP DATABASE IF EXISTS ${dbName}`);
    await admin.end();
  }
});
