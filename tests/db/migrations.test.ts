import { beforeAll, describe, expect, it } from "vitest";
import { loadMigrations, migrateDown, migrateUp, migrationStatus } from "@/db/migrator";
import { freshTestDatabase, query } from "./helpers";

const TABLES_0002 = [
  "admin_accounts", "admin_rate_limits", "admin_sessions", "admin_two_factors", "admin_users", "admin_verifications",
  "audit_log", "categories", "category_services", "contact_submissions", "content_items", "event_media", "events",
  "faqs", "gallery_items", "home_items", "journey_entries", "media_assets", "media_slots", "redirects", "revisions",
  "services", "site_settings", "sub_events", "team_members", "testimonials",
];
const EXPECTED_TABLES = [...TABLES_0002, "email_outbox", "preview_tokens"].sort();

const tables = (url: string) =>
  query<{ t: string }>(url, "select tablename as t from pg_tables where schemaname = 'public' and tablename <> '__migrations' order by 1")
    .then((r) => r.map((x) => x.t));
const enumCount = (url: string) =>
  query<{ n: string }>(url, "select count(*) as n from pg_type t join pg_namespace n on n.oid = t.typnamespace where n.nspname = 'public' and t.typtype = 'e'")
    .then((r) => Number(r[0].n));
const triggers = (url: string) =>
  query<{ t: string }>(url, "select tgname as t from pg_trigger where not tgisinternal order by 1").then((r) => r.map((x) => x.t));

let url: string;
beforeAll(async () => {
  url = await freshTestDatabase("migrations");
});

describe("migrations", () => {
  it("every up migration has a down migration", () => {
    const missing = loadMigrations().filter((m) => !m.downSql).map((m) => m.tag);
    expect(missing).toEqual([]);
  });

  it("up creates the full schema on an empty database", async () => {
    const ran = await migrateUp(url);
    expect(ran).toEqual(loadMigrations().map((m) => m.tag));
    expect(await tables(url)).toEqual(EXPECTED_TABLES);
    expect(await enumCount(url)).toBe(12);
    expect(await triggers(url)).toEqual(["audit_log_guard_trg", "audit_log_no_truncate"]);
  });

  it("up again is a no-op", async () => {
    expect(await migrateUp(url)).toEqual([]);
  });

  it("down one step reverts only the latest migration (contact emails in the outbox)", async () => {
    const cols = () => query<{ c: string }>(url, "select column_name as c from information_schema.columns where table_name = 'email_outbox' and column_name in ('attempts', 'submission_id', 'provider_id') order by 1")
      .then((r) => r.map((x) => x.c));
    expect(await cols()).toEqual(["attempts", "provider_id", "submission_id"]);
    await query(url, `insert into email_outbox (kind, to_email, subject) values ('invite', 'a@example.com', 'Invite'), ('contact_confirmation', 'v@example.com', 'Thanks')`);
    expect(await migrateDown(url, 1)).toEqual(["0005_contact_requests"]);
    expect(await cols()).toEqual([]);
    // Contact emails cannot exist under the old kind rule, so the down step removes them; others stay.
    expect(await query(url, "select kind from email_outbox")).toEqual([{ kind: "invite" }]);
    await query(url, "delete from email_outbox");
    expect(await tables(url)).toEqual(EXPECTED_TABLES);
  });

  it("down a second step reverts the media library columns", async () => {
    const cols = () => query<{ c: string }>(url, "select column_name as c from information_schema.columns where table_name = 'media_assets' and column_name in ('original_name', 'failure_reason') order by 1")
      .then((r) => r.map((x) => x.c));
    expect(await cols()).toEqual(["failure_reason", "original_name"]);
    expect(await migrateDown(url, 1)).toEqual(["0004_media_library"]);
    expect(await cols()).toEqual([]);
    expect(await tables(url)).toEqual(EXPECTED_TABLES);
  });

  it("down a third step reverts the admin panel tables", async () => {
    await query(url, `insert into admin_users (id, name, email, role, status) values
      ('u1', 'Active', 'a@example.com', 'owner', 'active'), ('u2', 'Invited', 'i@example.com', 'editor', 'invited')`);
    expect(await migrateDown(url, 1)).toEqual(["0003_admin_panel"]);
    expect(await tables(url)).toEqual(TABLES_0002);
    // Invited admins cannot exist under the old status rule, so the down step removes them; others stay.
    expect(await query(url, "select id from admin_users order by id")).toEqual([{ id: "u1" }]);
    await query(url, "delete from admin_users");
  });

  it("down a fourth step reverts media variants", async () => {
    const variantsColumn = () => query(url, "select 1 from information_schema.columns where table_name = 'media_assets' and column_name = 'variants'");
    expect(await variantsColumn()).toHaveLength(1);
    expect(await migrateDown(url, 1)).toEqual(["0002_media_variants"]);
    expect(await variantsColumn()).toHaveLength(0);
    expect(await triggers(url)).toEqual(["audit_log_guard_trg", "audit_log_no_truncate"]);
    expect(await tables(url)).toEqual(TABLES_0002);
  });

  it("down a fifth step removes the audit_log guard", async () => {
    expect(await migrateDown(url, 1)).toEqual(["0001_audit_log_append_only"]);
    expect(await triggers(url)).toEqual([]);
    expect(await tables(url)).toEqual(TABLES_0002);
    const fn = await query(url, "select 1 from pg_proc where proname = 'audit_log_guard'");
    expect(fn).toHaveLength(0);
  });

  it("down all leaves an empty schema (no tables, enums or functions)", async () => {
    await migrateUp(url);
    expect(await migrateDown(url, Infinity)).toEqual(["0005_contact_requests", "0004_media_library", "0003_admin_panel", "0002_media_variants", "0001_audit_log_append_only", "0000_init"]);
    expect(await tables(url)).toEqual([]);
    expect(await enumCount(url)).toBe(0);
    expect((await migrationStatus(url)).every((m) => !m.applied)).toBe(true);
  });

  it("up → down → up round-trips to the same schema", async () => {
    await migrateUp(url);
    const columns = () => query(url, `select table_name, column_name, data_type, is_nullable, column_default
      from information_schema.columns where table_schema = 'public' order by 1, 2`);
    const constraints = () => query(url, `select conrelid::regclass::text as t, conname, pg_get_constraintdef(oid) as def
      from pg_constraint where connamespace = 'public'::regnamespace order by 1, 2`);
    const before = [await columns(), await constraints()];
    await migrateDown(url, Infinity);
    await migrateUp(url);
    expect([await columns(), await constraints()]).toEqual(before);
  });

  it("detects a migration file that was edited after being applied", async () => {
    await query(url, "update __migrations set checksum = 'tampered' where tag = '0000_init'");
    await expect(migrateUp(url)).rejects.toThrow(/edited after it was applied/);
    expect((await migrationStatus(url)).find((m) => m.tag === "0000_init")?.modified).toBe(true);
    const real = loadMigrations()[0].checksum;
    await query(url, "update __migrations set checksum = $1 where tag = '0000_init'", [real]);
  });

  it("refuses to run down migrations against a non-local database", async () => {
    await expect(migrateDown("postgresql://u:p@db.example.neon.tech/x", 1)).rejects.toThrow(/non-local/);
  });
});
