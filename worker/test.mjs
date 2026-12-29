// Zero-dependency tests for the DYS GROUP API Worker.
// Uses Node's built-in SQLite (Node >= 22.5) in place of Cloudflare D1.
// Run with: node --test worker/test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import worker from "./src/index.js";

const MIGRATIONS = ["migrations/0001_init.sql", "migrations/0002_analytics_and_lang.sql"];

class Stmt {
  constructor(db, sql, params = []) {
    this.db = db;
    this.sql = sql;
    this.params = params;
  }
  bind(...args) {
    return new Stmt(this.db, this.sql, args);
  }
  async first() {
    return this.db.prepare(this.sql).get(...this.params) ?? null;
  }
  async all() {
    return { results: this.db.prepare(this.sql).all(...this.params) };
  }
  async run() {
    return this.runSync();
  }
  runSync() {
    const r = this.db.prepare(this.sql).run(...this.params);
    return { meta: { changes: Number(r.changes ?? 0) } };
  }
}

class D1 {
  constructor() {
    this.db = new DatabaseSync(":memory:");
    for (const file of MIGRATIONS) {
      this.db.exec(readFileSync(new URL(file, import.meta.url), "utf8"));
    }
  }
  prepare(sql) {
    return new Stmt(this.db, sql);
  }
  async batch(stmts) {
    return stmts.map((s) => s.runSync());
  }
  count(table, where = "1=1", ...params) {
    return this.db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${where}`).get(...params).n;
  }
}

const ORIGIN = "https://dysgroup.ir";
const WWW = "https://www.dysgroup.ir";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

function makeEnv() {
  return {
    DB: new D1(),
    ALLOWED_ORIGINS: "https://dysgroup.ir,https://www.dysgroup.ir",
    ANALYTICS_ORIGINS: "https://bazaarak.dysgroup.ir",
    ADMIN_PASSWORD: "test-password-123",
    ANALYTICS_SALT: "test-salt",
  };
}

const pending = [];
const ctx = { waitUntil: (p) => pending.push(p) };

async function call(env, path, { method = "GET", body, headers = {}, ip = "203.0.113.7" } = {}) {
  const h = new Headers({ "CF-Connecting-IP": ip, ...headers });
  let payload;
  if (body !== undefined) {
    if (typeof body === "string") payload = body;
    else {
      payload = JSON.stringify(body);
      h.set("Content-Type", "application/json");
    }
  }
  const request = new Request("https://api.dysgroup.ir" + path, { method, headers: h, body: payload });
  return worker.fetch(request, env, ctx);
}

let loginIp = 0;
async function login(env) {
  loginIp += 1;
  const res = await call(env, "/api/admin/login", {
    method: "POST",
    headers: { Origin: ORIGIN, "User-Agent": UA },
    body: { password: env.ADMIN_PASSWORD },
    ip: "198.51.100." + loginIp,
  });
  assert.equal(res.status, 200);
  const cookie = (res.headers.get("set-cookie") || "").split(";")[0];
  assert.match(cookie, /^dys_admin=[0-9a-f]{64}$/);
  return cookie;
}

test("health endpoint really checks the database", async () => {
  const env = makeEnv();
  const res = await call(env, "/api/health");
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, service: "dysgroup-api", database: "ok" });

  const broken = { ...env, DB: { prepare() { throw new Error("db down"); } } };
  const fail = await call(broken, "/api/health");
  assert.equal(fail.status, 503);
  assert.equal((await fail.json()).database, "error");
});

test("contact form validates input, ignores bots, rate-limits and stores messages", async () => {
  const env = makeEnv();
  const post = (body, ip, origin = ORIGIN) =>
    call(env, "/api/contact", { method: "POST", headers: { Origin: origin, "User-Agent": UA }, body, ip });

  const valid = { name: "علی رضایی", phone: "۰۹۱۲۳۴۵۶۷۸۹", email: "ali@example.com", subject: "سوال", message: "سلام" };

  assert.equal((await post({ ...valid, phone: "abc" }, "203.0.113.1")).status, 422);
  assert.equal((await post({ ...valid, email: "not-an-email" }, "203.0.113.1")).status, 422);
  assert.equal((await post({ ...valid, name: "   " }, "203.0.113.1")).status, 422);

  const honeypot = await post({ ...valid, website: "http://spam.example" }, "203.0.113.1");
  assert.equal(honeypot.status, 200);
  assert.equal(env.DB.count("contact_messages"), 0);

  const ok = await post(valid, "203.0.113.2");
  assert.equal(ok.status, 201);
  assert.equal(env.DB.count("contact_messages"), 1);

  const tooBig = await post({ ...valid, message: "x".repeat(70 * 1024) }, "203.0.113.3");
  assert.equal(tooBig.status, 413);

  // More than 5 submissions from the same IP within 15 minutes → 429.
  for (let i = 0; i < 5; i++) assert.equal((await post(valid, "203.0.113.4")).status, 201);
  assert.equal((await post(valid, "203.0.113.4")).status, 429);
});

test("admin endpoints require a session and same-origin writes", async () => {
  const env = makeEnv();
  const post = (path, body, headers = {}, ip = "203.0.113.20") =>
    call(env, path, { method: "POST", headers: { "User-Agent": UA, ...headers }, body, ip });

  assert.equal((await call(env, "/api/admin/contacts")).status, 401);
  assert.equal((await call(env, "/api/admin/stats?days=7")).status, 401);

  const badPass = await post("/api/admin/login", { password: "wrong" }, { Origin: ORIGIN });
  assert.equal(badPass.status, 401);

  const noOrigin = await post("/api/admin/login", { password: env.ADMIN_PASSWORD });
  assert.equal(noOrigin.status, 403);

  const evil = await post("/api/admin/login", { password: env.ADMIN_PASSWORD }, { Origin: "https://evil.example" });
  assert.equal(evil.status, 403);

  const cookie = await login(env);
  assert.equal((await call(env, "/api/admin/me", { headers: { Cookie: cookie } })).status, 200);

  // Valid session but missing/foreign Origin must still be rejected for writes (CSRF protection).
  const item = { type: "news", title: "خبر", excerpt: "خلاصه", body: "متن", status: "published", lang: "fa" };
  assert.equal((await post("/api/admin/content", item, { Cookie: cookie })).status, 403);
  assert.equal((await post("/api/admin/content", item, { Cookie: cookie, Origin: "https://evil.example" })).status, 403);
  assert.equal((await post("/api/admin/content", item, { Cookie: cookie, Origin: ORIGIN })).status, 201);

  // Oversized content body is rejected.
  assert.equal(
    (await post("/api/admin/content", { ...item, body: "x".repeat(70 * 1024) }, { Cookie: cookie, Origin: ORIGIN })).status,
    413,
  );

  // Logout invalidates the session.
  const out = await post("/api/admin/logout", {}, { Cookie: cookie, Origin: ORIGIN });
  assert.equal(out.status, 200);
  assert.equal((await call(env, "/api/admin/me", { headers: { Cookie: cookie } })).status, 401);
});

test("content lists and detail respect language and publish state", async () => {
  const env = makeEnv();
  const cookie = await login(env);
  const create = async (override) => {
    const res = await call(env, "/api/admin/content", {
      method: "POST",
      headers: { Origin: ORIGIN, Cookie: cookie, "User-Agent": UA },
      body: {
        type: "news",
        title: "عنوان",
        excerpt: "خلاصه",
        body: "متن کامل",
        status: "published",
        lang: "fa",
        ...override,
      },
    });
    assert.equal(res.status, 201);
    return (await res.json()).id;
  };

  const faId = await create({ title: "خبر فارسی", lang: "fa" });
  const enId = await create({ title: "English news", lang: "en" });
  const draftId = await create({ title: "پیش‌نویس", lang: "fa", status: "draft" });

  const faList = await (await call(env, "/api/content?type=news&limit=10")).json();
  assert.deepEqual(faList.items.map((i) => i.id), [faId]);
  const enList = await (await call(env, "/api/content?type=news&lang=en&limit=10")).json();
  assert.deepEqual(enList.items.map((i) => i.id), [enId]);
  assert.equal((await call(env, "/api/content?type=bad")).status, 400);

  const byId = (id, lang) => call(env, `/api/content/item?id=${id}${lang ? "&lang=" + lang : ""}`);

  assert.equal((await byId(faId, "en")).status, 404); // English page must not show a Persian item
  assert.equal((await byId(enId)).status, 200);
  const faItem = await byId(faId, "fa");
  assert.equal(faItem.status, 200);
  assert.equal((await faItem.json()).item.title, "خبر فارسی");
  assert.equal((await byId(draftId, "fa")).status, 404);
  assert.equal((await byId(faId, "de")).status, 400);
  assert.equal((await call(env, "/api/content/item?id=bad%20id")).status, 400);

  // Drafts are visible to the admin, publishing an update exposes them publicly.
  const upd = await call(env, `/api/admin/content/${draftId}`, {
    method: "PUT",
    headers: { Origin: ORIGIN, Cookie: cookie, "User-Agent": UA },
    body: { type: "news", title: "منتشر شد", excerpt: "خلاصه", body: "متن", status: "published", lang: "fa" },
  });
  assert.equal(upd.status, 200);
  assert.equal((await byId(draftId, "fa")).status, 200);

  const del = await call(env, `/api/admin/content/${draftId}`, {
    method: "DELETE",
    headers: { Origin: ORIGIN, Cookie: cookie, "User-Agent": UA },
  });
  assert.equal(del.status, 200);
  assert.equal((await byId(draftId, "fa")).status, 404);
});

test("analytics counts views and unique visitors, merges www, ignores bots and bad origins", async () => {
  const env = makeEnv();
  const hit = (body, { ip = "203.0.113.50", origin = ORIGIN, ua = UA, extra = {} } = {}) =>
    call(env, "/api/hit", {
      method: "POST",
      headers: { Origin: origin, "User-Agent": ua, ...extra },
      body: { path: "/pages/about.html", title: "درباره گروه", ref: "google.com", ...body },
      ip,
    });

  assert.equal((await hit({})).status, 204);
  assert.equal((await hit({})).status, 204); // same visitor, same path, later in the day
  assert.equal((await hit({}, { origin: WWW, ip: "203.0.113.51", body: {} })).status, 204);
  assert.equal((await hit({}, { ip: "203.0.113.52", ua: "Googlebot/2.1" })).status, 204); // bot
  assert.equal((await hit({}, { ip: "203.0.113.53", extra: { DNT: "1" } })).status, 204); // do not track
  assert.equal((await hit({}, { ip: "203.0.113.54", origin: "https://evil.example" })).status, 204);
  assert.equal((await hit({ path: "//evil" }, { ip: "203.0.113.55" })).status, 204);
  await Promise.all(pending.splice(0));

  const cookie = await login(env);
  const stats = async (query) => {
    const res = await call(env, "/api/admin/stats?" + query, { headers: { Cookie: cookie } });
    assert.equal(res.status, 200);
    return res.json();
  };

  const all = await stats("days=1&host=all");
  assert.equal(all.totals.views, 3);
  assert.equal(all.totals.visitors, 2);
  assert.equal(all.hosts.length, 1);
  assert.equal(all.hosts[0].host, "dysgroup.ir"); // www merged into the main site
  assert.equal(all.pages[0].path, "/pages/about.html");
  assert.equal(all.pages[0].views, 3);
  assert.equal(all.pages[0].visitors, 2);
  assert.equal(all.pages[0].title, "درباره گروه");
  // Referrers are counted per page view (all 3 counted hits carried ref=google.com).
  assert.equal(all.referrers.find((r) => r.val === "google.com").n, 3);
  assert.equal(all.devices.find((d) => d.val === "desktop").n, 3);

  const main = await stats("days=7&host=dysgroup.ir");
  assert.equal(main.totals.views, 3);
  assert.equal((await call(env, "/api/admin/stats?host=bad_host!", { headers: { Cookie: cookie } })).status, 400);
});

test("expired sessions and stale rate-limit rows are cleaned up", async () => {
  const env = makeEnv();
  const old = Math.floor(Date.now() / 1000) - 200000;
  await env.DB.prepare("INSERT INTO admin_sessions(token_hash,expires_at) VALUES(?,?)").bind("expired-hash", old).run();
  await env.DB.prepare("INSERT INTO rate_limits(key,count,window_start) VALUES(?,?,?)").bind("stale", 9, old).run();
  await env.DB.prepare("INSERT INTO analytics_visits(day,host,vhash,path) VALUES(?,?,?,?)")
    .bind("2020-01-01", "dysgroup.ir", "v", "/")
    .run();

  const originalRandom = Math.random;
  Math.random = () => 0; // force the periodic cleanup branch
  try {
    await call(env, "/api/hit", {
      method: "POST",
      headers: { Origin: ORIGIN, "User-Agent": UA },
      body: { path: "/", title: "خانه" },
      ip: "203.0.113.90",
    });
    await Promise.all(pending.splice(0));
  } finally {
    Math.random = originalRandom;
  }

  assert.equal(env.DB.count("admin_sessions", "token_hash=?", "expired-hash"), 0);
  assert.equal(env.DB.count("rate_limits", "key=?", "stale"), 0);
  assert.equal(env.DB.count("analytics_visits", "day=?", "2020-01-01"), 0);
});

test("malformed cookies, invalid types, missing records and edge cases return clean statuses", async () => {
  const env = makeEnv();

  // Malformed percent-encoding in cookie must return 401, not 500.
  assert.equal((await call(env, "/api/admin/me", { headers: { Cookie: "dys_admin=%E0%A4%A" } })).status, 401);

  // Non-string email / array payload in contact form must be rejected cleanly (422 / 400).
  assert.equal(
    (
      await call(env, "/api/contact", {
        method: "POST",
        headers: { Origin: ORIGIN, "User-Agent": UA },
        body: { name: "Ali", phone: "09123456789", email: 12345, subject: "Test", message: "Hello" },
        ip: "203.0.113.71",
      })
    ).status,
    422,
  );
  assert.equal(
    (
      await call(env, "/api/contact", {
        method: "POST",
        headers: { Origin: ORIGIN, "User-Agent": UA },
        body: [],
        ip: "203.0.113.72",
      })
    ).status,
    400,
  );

  // Multi-byte UTF-8 body exceeding 64KB in bytes (even if < 64K chars) is rejected with 413.
  assert.equal(
    (
      await call(env, "/api/contact", {
        method: "POST",
        headers: { Origin: ORIGIN, "User-Agent": UA },
        body: { name: "علی", phone: "09123456789", subject: "سوال", message: "س".repeat(35 * 1024) },
        ip: "203.0.113.73",
      })
    ).status,
    413,
  );

  // Invalid lang query on /api/content returns 400.
  assert.equal((await call(env, "/api/content?type=news&lang=de")).status, 400);

  // Invalid image_url (array coercion, http://) and empty lang rejected on admin content create.
  const cookie = await login(env);
  const badCreate = (override) =>
    call(env, "/api/admin/content", {
      method: "POST",
      headers: { Origin: ORIGIN, Cookie: cookie, "User-Agent": UA },
      body: { type: "news", title: "T", excerpt: "E", body: "B", status: "draft", lang: "fa", ...override },
    });
  assert.equal((await badCreate({ image_url: ["https://example.com/a.jpg"] })).status, 422);
  assert.equal((await badCreate({ image_url: "http://example.com/a.jpg" })).status, 422);
  assert.equal((await badCreate({ lang: "" })).status, 422);
  assert.equal((await badCreate({ body: 123 })).status, 422);

  // Updating nonexistent contact or deleting nonexistent content returns 404.
  assert.equal(
    (
      await call(env, "/api/admin/contacts/does-not-exist", {
        method: "PATCH",
        headers: { Origin: ORIGIN, Cookie: cookie, "User-Agent": UA },
        body: { status: "read" },
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await call(env, "/api/admin/content/does-not-exist", {
        method: "DELETE",
        headers: { Origin: ORIGIN, Cookie: cookie, "User-Agent": UA },
      })
    ).status,
    404,
  );

  // Path traversal rejected; float days truncated; www host normalized in stats.
  await call(env, "/api/hit", {
    method: "POST",
    headers: { Origin: ORIGIN, "User-Agent": UA },
    body: { path: "/../secret.html" },
    ip: "203.0.113.74",
  });
  await Promise.all(pending.splice(0));
  const statsRes = await call(env, "/api/admin/stats?days=3.8&host=www.dysgroup.ir", { headers: { Cookie: cookie } });
  assert.equal(statsRes.status, 200);
  const statsJson = await statsRes.json();
  assert.equal(statsJson.days, 3);
  assert.equal(statsJson.series.length, 3);
  assert.equal(statsJson.host, "dysgroup.ir");
  assert.equal(statsJson.totals.views, 0);
});

