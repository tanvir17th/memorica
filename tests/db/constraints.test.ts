import { beforeAll, describe, expect, it } from "vitest";
import { migrateUp } from "@/db/migrator";
import { freshTestDatabase, query } from "./helpers";

let url: string;
beforeAll(async () => {
  url = await freshTestDatabase("constraints");
  await migrateUp(url);
  await query(url, `insert into categories (key, type, name, piece_glyph, piece_name, tagline, description, accent_hex)
    values ('wedding', 'Wedding', 'Wedding', '♙', 'Pawn', 't', 'd', '#e8939b')`);
});

describe("audit_log is append-only (FR-134, BR-117)", () => {
  it("accepts inserts", async () => {
    await query(url, "insert into audit_log (action) values ('test.insert')");
  });
  it("rejects UPDATE", async () => {
    await expect(query(url, "update audit_log set action = 'x'")).rejects.toThrow(/append-only/);
  });
  it("rejects DELETE of entries younger than 365 days", async () => {
    await expect(query(url, "delete from audit_log")).rejects.toThrow(/append-only/);
  });
  it("rejects TRUNCATE", async () => {
    await expect(query(url, "truncate audit_log")).rejects.toThrow(/append-only/);
  });
  it("allows the retention job to delete entries older than 365 days", async () => {
    await query(url, "insert into audit_log (action, at) values ('old', now() - interval '400 days')");
    const r = await query(url, "delete from audit_log where action = 'old' returning id");
    expect(r).toHaveLength(1);
  });
});

describe("validation constraints", () => {
  const event = (slug: string, title = "A valid title") =>
    query(url, "insert into events (slug, category_id, title) values ($1, (select id from categories limit 1), $2)", [slug, title]);

  it.each(["Has-Caps", "double--dash", "-leading", "spaces here", "a".repeat(81)])("rejects slug %j", async (slug) => {
    await expect(event(slug)).rejects.toThrow(/events_slug_format/);
  });
  it("accepts a valid slug and rejects a duplicate", async () => {
    await event("imrose-farsad");
    await expect(event("imrose-farsad")).rejects.toThrow(/events_slug_key/);
  });
  it("rejects a title shorter than 3 characters", async () => {
    await expect(event("short-title", "ab")).rejects.toThrow(/events_title_len/);
  });
  it("rejects a malformed accent colour", async () => {
    await expect(query(url, `insert into categories (key, type, name, piece_glyph, piece_name, tagline, description, accent_hex)
      values ('x', 'X', 'X', '♙', 'Pawn', 't', 'd', 'red')`)).rejects.toThrow(/categories_accent_format/);
  });
  it("rejects alt text over 150 characters", async () => {
    await expect(query(url, "insert into media_assets (kind, provider, legacy_path, alt_text) values ('image', 'local', 'x.webp', $1)", ["a".repeat(151)]))
      .rejects.toThrow(/media_assets_alt_len/);
  });
  it("410 redirects have no target; 301 redirects need one", async () => {
    await query(url, "insert into redirects (from_path, code) values ('/gone', 410)");
    await expect(query(url, "insert into redirects (from_path, to_path, code) values ('/x', '/y', 410)")).rejects.toThrow(/redirects_target_check/);
    await expect(query(url, "insert into redirects (from_path, code) values ('/z', 301)")).rejects.toThrow(/redirects_target_check/);
  });
  it("rejects an unknown admin role", async () => {
    await expect(query(url, "insert into admin_users (id, name, email, role) values ('u1', 'n', 'a@b.c', 'superadmin')"))
      .rejects.toThrow(/admin_users_role_check/);
  });
  it("cannot delete a chapter that still has events (FR-114 AC2)", async () => {
    await expect(query(url, "delete from categories where key = 'wedding'")).rejects.toThrow(/foreign key/);
  });
});
