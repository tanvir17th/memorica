/**
 * Sprint 5 building blocks, without a database: one-time codes (RFC 6238
 * vectors), passwords, encryption, CSRF tokens, the hidden-address proxy,
 * the admin's design tokens, and that no public page names the admin
 * (TC-001 at the page level; the HTTP-level crawl is in tests/e2e-admin).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { isAdminRoute } from "@/admin/routes";
import { proxy } from "@/proxy";
import { COMMON_PASSWORDS } from "@/server/auth/common-passwords";
import { hashPassword, needsRehash, passwordProblems, verifyPassword } from "@/server/auth/password";
import { base32Decode, base32Encode, generateBackupCodes, hashBackupCode, otpauthUri, stepAt, totpCode, verifyTotp } from "@/server/auth/totp";
import { hmac, open, safeEqual, seal } from "@/server/crypto";
import { refreshSite, setRefresher } from "@/server/content/revalidate";
import { csrfToken, sameOrigin, verifyCsrfToken } from "@/server/csrf";
import { previewTokenId, signPreview } from "@/server/preview-token";
import { TEST_ADMIN_PATH, testEnv } from "./harness";

beforeAll(() => testEnv());

describe("one-time codes (SEC-102, RFC 6238)", () => {
  const secret = Buffer.from("12345678901234567890");
  const b32 = base32Encode(secret);

  it("matches the RFC 6238 SHA-1 test vectors (last six digits)", () => {
    const vectors: [number, string][] = [
      [59, "287082"], [1111111109, "081804"], [1111111111, "050471"],
      [1234567890, "005924"], [2000000000, "279037"], [20000000000, "353130"],
    ];
    for (const [seconds, code] of vectors) expect(totpCode(secret, stepAt(seconds * 1000)), String(seconds)).toBe(code);
  });

  it("base32 round-trips; the authenticator link carries the settings", () => {
    expect(b32).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    expect(base32Decode(b32)).toEqual(secret);
    expect(base32Decode(b32.toLowerCase().replace(/(.{4})/g, "$1 "))).toEqual(secret);
    const uri = new URL(otpauthUri(b32, "owner@example.com"));
    expect(uri.protocol).toBe("otpauth:");
    expect(Object.fromEntries(uri.searchParams)).toEqual({ secret: b32, issuer: "Memorica", algorithm: "SHA1", digits: "6", period: "30" });
  });

  it("accepts one step of clock drift either way, and never the same or an older step twice", () => {
    expect(verifyTotp(b32, "287082", { now: 59_000 })).toBe(1);
    expect(verifyTotp(b32, "287 082", { now: 89_000 })).toBe(1);
    expect(verifyTotp(b32, "287082", { now: 119_000 })).toBeNull();
    expect(verifyTotp(b32, "287082", { now: 59_000, lastUsedStep: 1 })).toBeNull();
    expect(verifyTotp(b32, "287082", { now: 59_000, lastUsedStep: 0 })).toBe(1);
    for (const bad of ["", "28708", "2870822", "abcdef", "28708x"]) expect(verifyTotp(b32, bad, { now: 59_000 }), bad).toBeNull();
  });

  it("backup codes: ten different ones, stored only as hashes, typed in any case or spacing", () => {
    const { codes, hashes } = generateBackupCodes();
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    for (const c of codes) expect(c).toMatch(/^[a-z2-9]{5}-[a-z2-9]{5}$/);
    expect(hashes).toEqual(codes.map(hashBackupCode));
    expect(hashes.join(" ")).not.toContain(codes[0].replace("-", ""));
    expect(hashBackupCode(` ${codes[0].toUpperCase().replace("-", " ")} `)).toBe(hashes[0]);
  });
});

describe("passwords (SEC-102)", () => {
  it("argon2id with the OWASP settings; right and wrong passwords; tampered hashes refused", async () => {
    const phc = await hashPassword("correct horse battery staple");
    expect(phc).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/);
    expect(await hashPassword("correct horse battery staple")).not.toBe(phc);
    expect(await verifyPassword("correct horse battery staple", phc)).toBe(true);
    expect(await verifyPassword("correct horse battery stapl", phc)).toBe(false);
    expect(needsRehash(phc)).toBe(false);
    const weak = phc.replace("m=19456", "m=1");
    expect(await verifyPassword("correct horse battery staple", weak)).toBe(false);
    expect(await verifyPassword("anything", null)).toBe(false);
    expect(needsRehash(phc.replace("t=2", "t=3"))).toBe(true);
  }, 20_000);

  it("explains what's wrong with a new password", () => {
    expect(passwordProblems("short")).toEqual(["Use at least 12 characters."]);
    expect(passwordProblems("x".repeat(257))).toContain("Use at most 256 characters.");
    const breached = COMMON_PASSWORDS.find((p) => /^[a-z0-9]{12,}$/.test(p))!;
    expect(passwordProblems(breached.toUpperCase())).toEqual(["This password appears in lists of breached passwords. Choose another."]);
    expect(COMMON_PASSWORDS.includes("zxzxzxzxzxzxzx")).toBe(false);
    expect(passwordProblems("zxzxzxzxzxzxzx")).toEqual(["Use more different characters."]);
    expect(passwordProblems("aaaaaaaaaaaaaaaa")).toHaveLength(1);
    expect(passwordProblems("rahimrahim12", { email: "rahim@example.com", name: "Rahim Uddin" })).toEqual(["Don't build the password from your name, email or the company name."]);
    expect(passwordProblems("memorica2026!")).toHaveLength(1);
    expect(passwordProblems("correct horse battery staple", { email: "rahim@example.com", name: "Rahim Uddin" })).toEqual([]);
  });
});

describe("encryption and signatures (SEC-102, SEC-106)", () => {
  afterEach(() => testEnv());

  it("sealed values open only with the same purpose and secret, and not after any change", () => {
    const sealed = seal("totp-secret", "JBSWY3DPEHPK3PXP");
    expect(sealed).toMatch(/^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+$/);
    expect(seal("totp-secret", "JBSWY3DPEHPK3PXP")).not.toBe(sealed);
    expect(open("totp-secret", sealed)).toBe("JBSWY3DPEHPK3PXP");
    expect(open("outbox", sealed)).toBeNull();
    const [v, iv, body] = sealed.split(".");
    const flipped = body.slice(0, 5) + (body[5] === "A" ? "B" : "A") + body.slice(6);
    expect(open("totp-secret", `${v}.${iv}.${flipped}`)).toBeNull();
    expect(open("totp-secret", "v1.x.y")).toBeNull();
    expect(open("totp-secret", "garbage")).toBeNull();
    process.env.AUTH_SECRET = "a-different-secret-for-this-test-only-0123456789";
    expect(open("totp-secret", sealed)).toBeNull();
  });

  it("HMAC keys differ per purpose; comparison is exact", () => {
    expect(hmac("csrf", "x")).not.toBe(hmac("preview", "x"));
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});

describe("CSRF (SEC-104)", () => {
  it("a token works only for its own session and only for a while", () => {
    const now = Date.now();
    const token = csrfToken("session-a", now);
    expect(verifyCsrfToken(token, "session-a", now + 60_000)).toBe(true);
    expect(verifyCsrfToken(token, "session-b", now)).toBe(false);
    expect(verifyCsrfToken(token, "session-a", now + 12 * 60 * 60_000 + 1)).toBe(false);
    expect(verifyCsrfToken(csrfToken("anon", now), "anon", now + 2 * 60 * 60_000 + 1)).toBe(false);
    expect(verifyCsrfToken(csrfToken("session-a", now + 5 * 60_000), "session-a", now)).toBe(false);
    for (const bad of [null, "", "abc", "x.y", `${token}x`, "a".repeat(300)]) expect(verifyCsrfToken(bad, "session-a", now)).toBe(false);
  });

  it("requests must come from the admin's own origin", () => {
    const req = (headers: Record<string, string>) => new Request("http://localhost:4403/x", { method: "POST", headers: { host: "localhost:4403", ...headers } });
    expect(sameOrigin(req({ origin: "http://localhost:4403" }))).toBe(true);
    expect(sameOrigin(req({ origin: "https://evil.example" }))).toBe(false);
    expect(sameOrigin(req({ origin: "null" }))).toBe(false);
    expect(sameOrigin(req({ referer: "http://localhost:4403/somewhere" }))).toBe(true);
    expect(sameOrigin(req({ referer: "https://evil.example/localhost:4403" }))).toBe(false);
    expect(sameOrigin(req({}))).toBe(false);
    expect(sameOrigin(req({ origin: "https://www.memorica.events", "x-forwarded-host": "www.memorica.events", "x-forwarded-proto": "https" }))).toBe(true);
  });
});

describe("the hidden address (FR-101, SEC-101, SEC-107, SEC-111)", () => {
  afterEach(() => testEnv());
  const call = (path: string) => proxy(new NextRequest(new URL(path, "http://localhost:4403")));
  const rewrite = (r: Response) => {
    const to = r.headers.get("x-middleware-rewrite");
    return to ? new URL(to).pathname + new URL(to).search : null;
  };

  it("the internal names, and any other unknown address, get the site's 404 page", () => {
    const forged = `6f9619ff-8b86-4011-b42d-00cf4fc964ff_${"A".repeat(43)}`;
    for (const path of [
      "/studio", "/studio/login", "/studio/api/auth/session", "/studio-preview/abcdefghijklmnopqrstuvwxyz", "/preview", "/preview/short", "/preview/a/b",
      `/preview/${forged}`, `/${TEST_ADMIN_PATH}/no-such-page`, `/${TEST_ADMIN_PATH}/users/extra`, "/about", "/nope.html", "/404", "/not-found", "/favicon.ico", "/api/other",
    ]) {
      const r = call(path);
      expect(r.status, path).toBe(404);
      expect(rewrite(r), path).toBe("/not-found");
      expect(r.headers.get("x-robots-tag"), path).toBeNull();
    }
  });

  it("admin pages: rewritten to the app, with a fresh nonce in the CSP and no caching or indexing", () => {
    const a = call(`/${TEST_ADMIN_PATH}/content/faqs?scope=x`);
    const b = call(`/${TEST_ADMIN_PATH}/login`);
    expect(rewrite(a)).toBe("/studio/content/faqs?scope=x");
    expect(rewrite(b)).toBe("/studio/login");
    expect(rewrite(call(`/${TEST_ADMIN_PATH}`))).toBe("/studio");
    const policy = a.headers.get("content-security-policy")!;
    const nonce = /'nonce-([A-Za-z0-9+/=]+)'/.exec(policy)![1];
    expect(nonce).toHaveLength(24);
    expect(b.headers.get("content-security-policy")).not.toContain(nonce);
    expect(a.headers.get("x-middleware-request-x-nonce")).toBe(nonce);
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("connect-src 'self' https://api.cloudinary.com");
    expect(policy).not.toContain("unsafe-eval");
    expect(Object.fromEntries(["x-robots-tag", "cache-control", "referrer-policy", "x-frame-options", "x-content-type-options"].map((h) => [h, a.headers.get(h)]))).toEqual({
      "x-robots-tag": "noindex, nofollow", "cache-control": "no-store, max-age=0", "referrer-policy": "same-origin", "x-frame-options": "DENY", "x-content-type-options": "nosniff",
    });
  });

  it("preview links are public but never indexed, cached, framed or leaked by referrer", () => {
    const id = "6f9619ff-8b86-4011-b42d-00cf4fc964ff";
    const token = `${id}_${signPreview(id)}`;
    expect(previewTokenId(token)).toBe(id);
    expect(previewTokenId(token.slice(0, -1) + (token.endsWith("A") ? "B" : "A"))).toBeNull();
    const r = call(`/preview/${token}?page=about&bare=1`);
    expect(rewrite(r)).toBe(`/studio-preview/${token}?page=about&bare=1`);
    expect(r.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(r.headers.get("cache-control")).toBe("no-store, max-age=0");
    expect(r.headers.get("referrer-policy")).toBe("no-referrer");
    expect(r.headers.get("content-security-policy")).toBe("frame-ancestors 'none'");
  });

  it("the page refresh and contact form endpoints pass through; without a valid ADMIN_PATH there is no admin at all", () => {
    expect(call("/api/revalidate").headers.get("x-middleware-next")).toBe("1");
    expect(call("/api/contact").headers.get("x-middleware-next")).toBe("1");
    expect(call("/api/contact").headers.get("x-middleware-rewrite")).toBeNull();
    process.env.ADMIN_PATH = "short";
    expect(rewrite(call("/short/login"))).toBe("/not-found");
    delete process.env.ADMIN_PATH;
    expect(rewrite(call(`/${TEST_ADMIN_PATH}/login`))).toBe("/not-found");
  });

  it("the matcher leaves the public pages, their files and Next's own files alone", async () => {
    // Compiled the way Next compiles it (build: tryToParsePath; run time: new RegExp(regexStr)).
    const { config } = await import("@/proxy");
    const { tryToParsePath } = await import("next/dist/lib/try-to-parse-path");
    const re = new RegExp(tryToParsePath(config.matcher[0]).regexStr!);
    for (const skip of ["/", "/about.html", "/services.html", "/events.html", "/gallery.html", "/journey.html", "/contact.html", "/assets/css/site.css", "/_next/static/chunks/x.js", "/__nextjs_original-stack-frame", "/_vercel/insights/script.js"]) {
      expect(re.test(skip), skip).toBe(false);
    }
    for (const run of ["/nope.html", "/about.html.bak", "/About.html", "/about", "/studio", "/preview/x", "/api/revalidate", "/api/contact", `/${TEST_ADMIN_PATH}/login`, "/404", "/index.htm"]) {
      expect(re.test(run), run).toBe(true);
    }
  });

  it("only known admin pages exist", () => {
    const uuid = "6f9619ff-8b86-4011-b42d-00cf4fc964ff";
    for (const ok of ["", "/login", "/login/code", "/content/events", "/content/events/new", "/content/slots/home~hero", "/media", "/api/content/faqs/12/publish",
      "/requests", `/requests/${uuid}`, "/outbox"]) expect(isAdminRoute(ok), ok).toBe(true);
    for (const bad of ["/", "/../x", "/content", "/login/../../etc", "/api/../studio", "/content/events/a/b/c", "/requests/abc", `/requests/${uuid}/x`, "/requests/"]) {
      expect(isAdminRoute(bad), bad).toBe(false);
    }
  });
});

describe("design tokens (brief: the admin reuses the site's)", () => {
  it("admin.css starts with the site's :root block, unchanged", () => {
    const root = (css: string) => /:root\s*\{[^}]*\}/.exec(css)?.[0];
    const site = root(readFileSync("legacy/assets/css/site.css", "utf8"));
    expect(site).toBeTruthy();
    expect(root(readFileSync("src/app/studio/admin.css", "utf8"))).toBe(site);
  });
});

describe("TC-001: nothing public names the admin", () => {
  const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });

  it("no public file mentions the admin, its address or signing in", () => {
    const words = /\b(admin|administrator|login|log in|sign in|studio|dashboard|cms)\b/i;
    const checked = files("public").filter((f) => /\.(html|js|css|txt|xml|json|svg|webmanifest)$/.test(f));
    expect(checked.length).toBeGreaterThan(5);
    for (const f of checked) {
      const text = readFileSync(f, "utf8");
      expect(words.exec(text)?.[0] ?? null, f).toBeNull();
      expect(text.includes(TEST_ADMIN_PATH), f).toBe(false);
    }
  });
});

describe("page refresh on a protected Vercel preview (Sprint 7)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
    setRefresher(null);
  });
  async function refreshHeaders() {
    const seen: Headers[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      seen.push(new Headers(init.headers));
      return Response.json({ ok: true, refreshed: ["/"], failed: [] });
    });
    setRefresher(null); // the real HTTP refresher, with fetch stubbed
    const result = await refreshSite(new Request("https://preview.example/x"), ["/"]);
    expect(result).toEqual({ ok: true, refreshed: ["/"], failed: [] });
    return seen[0];
  }

  it("sends Vercel's bypass header only when the deployment has the secret", async () => {
    expect((await refreshHeaders()).has("x-vercel-protection-bypass")).toBe(false);
    process.env.VERCEL_AUTOMATION_BYPASS_SECRET = "bypass-secret-for-tests-0123456789";
    const headers = await refreshHeaders();
    expect(headers.get("x-vercel-protection-bypass")).toBe("bypass-secret-for-tests-0123456789");
    expect(headers.get("x-revalidate-token")).toMatch(/^\d+\./);
  });
});
