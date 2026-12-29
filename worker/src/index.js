const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
      ...headers,
    },
  });

const uuid = () => crypto.randomUUID();
const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
async function sha(value) {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}
function cookieValue(request, name) {
  const raw = request.headers.get("Cookie") || "";
  const part = raw.split(";").map((x) => x.trim()).find((x) => x.startsWith(name + "="));
  if (!part) return null;
  try {
    return decodeURIComponent(part.slice(name.length + 1));
  } catch {
    return null;
  }
}
function slugify(s) {
  return (
    String(s)
      .normalize("NFKC")
      .toLowerCase()
      .trim()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 150) || uuid()
  );
}
function validText(v, max) {
  return typeof v === "string" && v.trim().length > 0 && v.length <= max;
}
function validImageUrl(v) {
  if (v === undefined || v === null || v === "") return true;
  if (typeof v !== "string") return false;
  const trimmed = v.trim();
  if (!trimmed) return true;
  if (trimmed.length > 1000) return false;
  try {
    return new URL(trimmed).protocol === "https:";
  } catch {
    return false;
  }
}
function makeCors(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((x) => x.trim()).filter(Boolean);
  const h = {
    Vary: "Origin",
    "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Max-Age": "600",
  };
  if (allowed.includes(origin)) h["Access-Control-Allow-Origin"] = origin;
  return h;
}
function withCors(response, cors) {
  const h = new Headers(response.headers);
  for (const [k, v] of Object.entries(cors)) h.set(k, v);
  return new Response(response.body, { status: response.status, headers: h });
}
async function rateLimit(db, key, max, windowSeconds) {
  const now = Math.floor(Date.now() / 1000);
  await db
    .prepare(
      `INSERT INTO rate_limits(key,count,window_start) VALUES(?,1,?)
       ON CONFLICT(key) DO UPDATE SET
         count=CASE WHEN window_start+? < ? THEN 1 ELSE count+1 END,
         window_start=CASE WHEN window_start+? < ? THEN ? ELSE window_start END`,
    )
    .bind(key, now, windowSeconds, now, windowSeconds, now, now)
    .run();
  const row = await db.prepare("SELECT count FROM rate_limits WHERE key=?").bind(key).first();
  return (row?.count || 0) <= max;
}
function sameOriginOk(request, env) {
  const origin = request.headers.get("Origin") || "";
  return (env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean)
    .includes(origin);
}
function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function adminSession(request, env) {
  const token = cookieValue(request, "dys_admin");
  if (!token) return false;
  const hash = await sha(token);
  const row = await env.DB.prepare("SELECT token_hash FROM admin_sessions WHERE token_hash=? AND expires_at>?")
    .bind(hash, Math.floor(Date.now() / 1000))
    .first();
  return !!row;
}
// Rejects oversized or malformed JSON bodies without buffering unbounded input.
const MAX_BODY_BYTES = 64 * 1024;
const UTF8 = new TextEncoder();
async function readJson(request) {
  const declared = Number(request.headers.get("Content-Length") || 0);
  if (declared > MAX_BODY_BYTES) return { tooLarge: true, data: null };
  const text = await request.text().catch(() => "");
  if (UTF8.encode(text).byteLength > MAX_BODY_BYTES) return { tooLarge: true, data: null };
  try {
    return { tooLarge: false, data: JSON.parse(text) };
  } catch {
    return { tooLarge: false, data: null };
  }
}
const BOT_RE =
  /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|curl|wget|python-requests|axios|node-fetch|go-http|monitor|uptime/i;
const tehranDay = () => new Date(Date.now() + 12600000).toISOString().slice(0, 10);
const addDays = (day, n) => new Date(Date.parse(day + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
function analyticsOrigins(env) {
  return [...(env.ANALYTICS_ORIGINS || "").split(","), ...(env.ALLOWED_ORIGINS || "").split(",")]
    .map((x) => x.trim())
    .filter(Boolean);
}
function makeAnalyticsCors(request, env) {
  const origin = request.headers.get("Origin") || "";
  const h = { Vary: "Origin", "Access-Control-Allow-Methods": "POST,OPTIONS", "Access-Control-Allow-Headers": "Content-Type" };
  if (analyticsOrigins(env).includes(origin)) h["Access-Control-Allow-Origin"] = origin;
  return h;
}
function corsFor(request, env) {
  return new URL(request.url).pathname === "/api/hit" ? makeAnalyticsCors(request, env) : makeCors(request, env);
}
function normalizePath(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (trimmed.includes("..")) return null;
  const m = /^(\/(?:[A-Za-z0-9._-]+\/){0,3}(?:[A-Za-z0-9._-]+\.html)?)(?:\?id=([\w-]{1,80}))?$/.exec(trimmed);
  if (!m || m[1].length > 120) return null;
  return m[1].replace(/index\.html$/, "") + (m[2] ? "?id=" + m[2] : "");
}
function deviceOf(ua) {
  return /iPad|Tablet/i.test(ua) ? "tablet" : /Mobi|Android|iPhone/i.test(ua) ? "mobile" : "desktop";
}
async function trackHit(request, env, ctx, ip) {
  const quiet = () => new Response(null, { status: 204 });
  const origin = request.headers.get("Origin") || "";
  if (!analyticsOrigins(env).includes(origin)) return quiet();
  const ua = request.headers.get("User-Agent") || "";
  if (!ua || BOT_RE.test(ua) || request.headers.get("DNT") === "1" || request.headers.get("Sec-GPC") === "1")
    return quiet();
  const { data: d } = await readJson(request);
  if (!d || typeof d !== "object" || Array.isArray(d)) return quiet();
  const path = normalizePath(d.path);
  if (!path) return quiet();
  // "www." visitors belong to the same site as the apex domain, so keep them in one bucket.
  const host = new URL(origin).hostname.toLowerCase().replace(/^www\./, "");
  const day = tehranDay();
  const vh = (await sha((env.ANALYTICS_SALT || env.ADMIN_PASSWORD || "dys") + "|" + day + "|" + ip + "|" + ua)).slice(0, 24);
  if (!(await rateLimit(env.DB, "hit:" + vh, 400, 3600))) return quiet();
  const bump = (dim, val) =>
    env.DB.prepare(
      "INSERT INTO analytics_dim(day,host,dim,val,views) VALUES(?,?,?,?,1) ON CONFLICT(day,host,dim,val) DO UPDATE SET views=views+1",
    ).bind(day, host, dim, val);
  const st = [
    env.DB.prepare(
      "INSERT INTO analytics_daily(day,host,path,views,visitors) VALUES(?,?,?,1,CASE WHEN EXISTS(SELECT 1 FROM analytics_visits WHERE day=? AND host=? AND vhash=? AND path=?) THEN 0 ELSE 1 END) ON CONFLICT(day,host,path) DO UPDATE SET views=views+1,visitors=visitors+excluded.visitors",
    ).bind(day, host, path, day, host, vh, path),
    env.DB.prepare("INSERT OR IGNORE INTO analytics_visits(day,host,vhash,path) VALUES(?,?,?,?)").bind(day, host, vh, path),
    env.DB.prepare(
      "INSERT INTO analytics_dim(day,host,dim,val,views) VALUES(?,?,'uv','site',CASE WHEN EXISTS(SELECT 1 FROM analytics_site_visitors WHERE day=? AND host=? AND vhash=?) THEN 0 ELSE 1 END) ON CONFLICT(day,host,dim,val) DO UPDATE SET views=views+excluded.views",
    ).bind(day, host, day, host, vh),
    env.DB.prepare("INSERT OR IGNORE INTO analytics_site_visitors(day,host,vhash) VALUES(?,?,?)").bind(day, host, vh),
    bump("country", String((request.cf && request.cf.country) || "XX").slice(0, 2).toUpperCase()),
    bump("device", deviceOf(ua)),
  ];
  const ref = String(d.ref || "").toLowerCase();
  if (/^[a-z0-9.-]{3,80}$/.test(ref) && ref !== host) st.push(bump("ref", ref));
  const title = typeof d.title === "string" ? d.title.replace(/[\r\n\t]+/g, " ").trim().slice(0, 120) : "";
  if (title)
    st.push(
      env.DB.prepare("INSERT INTO analytics_titles(host,path,title) VALUES(?,?,?) ON CONFLICT(host,path) DO UPDATE SET title=excluded.title").bind(
        host,
        path,
        title,
      ),
    );
  await env.DB.batch(st);
  if (Math.random() < 0.02) {
    const cut = addDays(day, -2);
    const now = Math.floor(Date.now() / 1000);
    const job = env.DB.batch([
      env.DB.prepare("DELETE FROM analytics_visits WHERE day<?").bind(cut),
      env.DB.prepare("DELETE FROM analytics_site_visitors WHERE day<?").bind(cut),
      env.DB.prepare("DELETE FROM rate_limits WHERE window_start<?").bind(now - 86400),
      env.DB.prepare("DELETE FROM admin_sessions WHERE expires_at<?").bind(now),
    ]).catch((err) => console.error("dysgroup-api cleanup error:", err));
    if (ctx && ctx.waitUntil) ctx.waitUntil(job);
  }
  return quiet();
}
async function statsFor(env, url) {
  const days = Math.min(Math.max(Math.trunc(Number(url.searchParams.get("days") || 7) || 7), 1), 365);
  const rawHost = (url.searchParams.get("host") || "all").toLowerCase().trim();
  const host = rawHost === "all" ? "all" : rawHost.replace(/^www\./, "");
  if (host !== "all" && !/^[a-z0-9.-]{3,80}$/.test(host)) return json({ error: "سایت نامعتبر است." }, 400);
  const today = tehranDay();
  const from = addDays(today, -(days - 1));
  const hf = host === "all" ? "" : " AND host=?";
  const b = host === "all" ? [from] : [from, host];
  const dhf = host === "all" ? "" : " AND d.host=?";
  const q = async (sql, ...extra) => (await env.DB.prepare(sql).bind(...extra).all()).results || [];
  const [vSeries, uSeries, hostViews, hostUv, pages, ref, country, device] = await Promise.all([
    q(`SELECT day,SUM(views) n FROM analytics_daily WHERE day>=?${hf} GROUP BY day`, ...b),
    q(`SELECT day,SUM(views) n FROM analytics_dim WHERE dim='uv' AND day>=?${hf} GROUP BY day`, ...b),
    q("SELECT host,SUM(views) n FROM analytics_daily WHERE day>=? GROUP BY host ORDER BY n DESC", from),
    q("SELECT host,SUM(views) n FROM analytics_dim WHERE dim='uv' AND day>=? GROUP BY host", from),
    q(
      `SELECT d.host host,d.path path,SUM(d.views) views,SUM(d.visitors) visitors,t.title title
       FROM analytics_daily d LEFT JOIN analytics_titles t ON t.host=d.host AND t.path=d.path
       WHERE d.day>=?${dhf} GROUP BY d.host,d.path ORDER BY views DESC LIMIT 40`,
      ...b,
    ),
    ...["ref", "country", "device"].map((dim) =>
      q(`SELECT val,SUM(views) n FROM analytics_dim WHERE dim='${dim}' AND day>=?${hf} GROUP BY val ORDER BY n DESC LIMIT 10`, ...b),
    ),
  ]);
  const vm = Object.fromEntries(vSeries.map((r) => [r.day, r.n]));
  const um = Object.fromEntries(uSeries.map((r) => [r.day, r.n]));
  const series = [];
  for (let i = 0; i < days; i++) {
    const day = addDays(from, i);
    series.push({ day, views: vm[day] || 0, visitors: um[day] || 0 });
  }
  const uvm = Object.fromEntries(hostUv.map((r) => [r.host, r.n]));
  return json({
    days,
    host,
    from,
    to: today,
    totals: { views: series.reduce((a, r) => a + r.views, 0), visitors: series.reduce((a, r) => a + r.visitors, 0) },
    series,
    hosts: hostViews.map((r) => ({ host: r.host, views: r.n, visitors: uvm[r.host] || 0 })),
    pages,
    referrers: ref,
    countries: country,
    devices: device,
  });
}
function plain(v, max) {
  return String(v ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .trim()
    .slice(0, max);
}
function htmlEsc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function notifyContact(env, ctx, m) {
  if (!env.RESEND_API_KEY || !env.NOTIFY_EMAIL) return;
  const body = {
    from: env.NOTIFY_FROM || "DYS GROUP <onboarding@resend.dev>",
    to: [env.NOTIFY_EMAIL],
    subject: "پیام جدید از سایت: " + plain(m.subject, 100),
    html:
      `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;line-height:1.9">` +
      `<p><b>نام:</b> ${htmlEsc(m.name)}</p><p><b>تلفن:</b> ${htmlEsc(m.phone)}</p>` +
      `<p><b>ایمیل:</b> ${htmlEsc(m.email || "—")}</p><p><b>موضوع:</b> ${htmlEsc(m.subject)}</p>` +
      `<p style="white-space:pre-wrap">${htmlEsc(m.message)}</p><hr>` +
      `<p style="color:#777">برای پاسخ و مدیریت پیام‌ها وارد dysgroup.ir/admin شوید.</p></div>`,
  };
  if (m.email) body.reply_to = m.email;
  const job = fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
    .then((res) => {
      if (!res.ok) console.error("dysgroup-api notify failed:", res.status);
    })
    .catch((err) => console.error("dysgroup-api notify error:", err));
  if (ctx && ctx.waitUntil) ctx.waitUntil(job);
}

async function handle(request, env, ctx) {
  const cors = corsFor(request, env);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  const url = new URL(request.url);
  const path = url.pathname;
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";

  if (path === "/api/hit" && request.method === "POST") return trackHit(request, env, ctx, ip);

  if (path === "/api/health" && request.method === "GET") {
    try {
      await env.DB.prepare("SELECT 1 AS ok").first();
      return json({ ok: true, service: "dysgroup-api", database: "ok" });
    } catch {
      return json({ ok: false, service: "dysgroup-api", database: "error" }, 503);
    }
  }

  if (path === "/api/contact" && request.method === "POST") {
    const { data, tooLarge } = await readJson(request);
    if (tooLarge) return json({ error: "حجم درخواست بیش از حد مجاز است." }, 413);
    if (!data || typeof data !== "object" || Array.isArray(data)) return json({ error: "درخواست نامعتبر است." }, 400);
    if (data.website) return json({ ok: true });
    if (!validText(data.name, 100) || !validText(data.phone, 30) || !validText(data.subject, 120) || !validText(data.message, 3000))
      return json({ error: "لطفاً همه فیلدهای ضروری را درست تکمیل کنید." }, 422);
    const hasEmail = data.email !== undefined && data.email !== null && data.email !== "";
    if (hasEmail && (typeof data.email !== "string" || data.email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())))
      return json({ error: "ایمیل نامعتبر است." }, 422);
    if (!/^[0-9۰-۹٠-٩+()\-\s]{5,30}$/.test(data.phone.trim())) return json({ error: "شماره تماس نامعتبر است." }, 422);
    if (!(await rateLimit(env.DB, "contact:" + (await sha(ip)), 5, 900)))
      return json({ error: "تعداد درخواست‌ها بیش از حد مجاز است. کمی بعد دوباره تلاش کنید." }, 429);
    const cleanEmail = hasEmail ? data.email.trim() : null;
    await env.DB.prepare("INSERT INTO contact_messages(id,name,phone,email,subject,message) VALUES(?,?,?,?,?,?)")
      .bind(uuid(), data.name.trim(), data.phone.trim(), cleanEmail, data.subject.trim(), data.message.trim())
      .run();
    notifyContact(env, ctx, {
      name: data.name.trim(),
      phone: data.phone.trim(),
      email: cleanEmail || "",
      subject: data.subject.trim(),
      message: data.message.trim(),
    });
    return json({ ok: true, message: "پیام ثبت شد." }, 201);
  }

  if (path === "/api/content" && request.method === "GET") {
    const type = url.searchParams.get("type");
    if (!["news", "project", "company"].includes(type)) return json({ error: "نوع محتوا نامعتبر است." }, 400);
    const limit = Math.min(Math.max(Math.trunc(Number(url.searchParams.get("limit") || 12) || 12), 1), 30);
    const rawLang = url.searchParams.get("lang");
    if (rawLang !== null && rawLang !== "" && !["fa", "en"].includes(rawLang))
      return json({ error: "زبان محتوا نامعتبر است." }, 400);
    const lang = rawLang === "en" ? "en" : "fa";
    const { results } = await env.DB.prepare(
      "SELECT id,type,lang,title,slug,excerpt,image_url,created_at FROM content_items WHERE type=? AND lang=? AND status='published' ORDER BY created_at DESC LIMIT ?",
    )
      .bind(type, lang, limit)
      .all();
    return json({ items: results || [] });
  }

  if (path === "/api/content/item" && request.method === "GET") {
    const id = url.searchParams.get("id") || "";
    if (!/^[\w-]{1,80}$/.test(id)) return json({ error: "شناسه محتوا نامعتبر است." }, 400);
    // Pages pass their own language so an English page never renders a Persian item (and vice versa).
    const lang = url.searchParams.get("lang");
    if (lang !== null && lang !== "" && !["fa", "en"].includes(lang))
      return json({ error: "زبان محتوا نامعتبر است." }, 400);
    const cols = "id,type,lang,title,slug,excerpt,body,image_url,created_at,updated_at";
    const item = lang
      ? await env.DB.prepare(`SELECT ${cols} FROM content_items WHERE id=? AND status='published' AND lang=?`).bind(id, lang).first()
      : await env.DB.prepare(`SELECT ${cols} FROM content_items WHERE id=? AND status='published'`).bind(id).first();
    if (!item) return json({ error: "محتوای منتشرشده پیدا نشد." }, 404);
    return json({ item });
  }

  if (path.startsWith("/api/admin/") && request.method !== "GET" && !sameOriginOk(request, env))
    return json({ error: "درخواست از مبدأ مجاز ارسال نشده است." }, 403);

  if (path === "/api/admin/login" && request.method === "POST") {
    if (!env.ADMIN_PASSWORD) return json({ error: "رمز مدیر هنوز در تنظیمات Worker تعریف نشده است." }, 503);
    if (!(await rateLimit(env.DB, "login:" + (await sha(ip)), 8, 900)))
      return json({ error: "تلاش‌های ورود بیش از حد مجاز است." }, 429);
    const { data: body, tooLarge } = await readJson(request);
    if (tooLarge) return json({ error: "حجم درخواست بیش از حد مجاز است." }, 413);
    const data = body && typeof body === "object" ? body : {};
    const a = await sha(String(data.password || ""));
    const b = await sha(env.ADMIN_PASSWORD);
    if (!safeEqual(a, b)) return json({ error: "رمز عبور صحیح نیست." }, 401);
    const nowS = Math.floor(Date.now() / 1000);
    await env.DB.batch([
      env.DB.prepare("DELETE FROM admin_sessions WHERE expires_at<?").bind(nowS),
      env.DB.prepare("DELETE FROM rate_limits WHERE window_start<?").bind(nowS - 86400),
    ]);
    const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
    const hash = await sha(token);
    const expires = Math.floor(Date.now() / 1000) + 43200;
    await env.DB.prepare("INSERT INTO admin_sessions(token_hash,expires_at) VALUES(?,?)").bind(hash, expires).run();
    return json({ ok: true }, 200, { "Set-Cookie": `dys_admin=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200` });
  }

  if (path.startsWith("/api/admin/")) {
    if (path === "/api/admin/logout" && request.method === "POST") {
      const token = cookieValue(request, "dys_admin");
      if (token) await env.DB.prepare("DELETE FROM admin_sessions WHERE token_hash=?").bind(await sha(token)).run();
      return json({ ok: true }, 200, { "Set-Cookie": "dys_admin=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0" });
    }
    if (!(await adminSession(request, env))) return json({ error: "برای ادامه وارد پنل مدیریت شوید." }, 401);
    if (path === "/api/admin/me" && request.method === "GET") return json({ ok: true });
    if (path === "/api/admin/stats" && request.method === "GET") return statsFor(env, url);
    if (path === "/api/admin/contacts" && request.method === "GET") {
      const { results } = await env.DB.prepare("SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 200").all();
      return json({ items: results || [] });
    }
    const contactMatch = path.match(/^\/api\/admin\/contacts\/([\w-]+)$/);
    if (contactMatch && request.method === "PATCH") {
      const { data, tooLarge } = await readJson(request);
      if (tooLarge) return json({ error: "حجم درخواست بیش از حد مجاز است." }, 413);
      const body = data && typeof data === "object" ? data : {};
      if (!["new", "read", "archived"].includes(body.status)) return json({ error: "وضعیت نامعتبر است." }, 422);
      const up = await env.DB.prepare("UPDATE contact_messages SET status=? WHERE id=?").bind(body.status, contactMatch[1]).run();
      if (!up.meta.changes) return json({ error: "پیام پیدا نشد." }, 404);
      return json({ ok: true });
    }
    if (path === "/api/admin/content" && request.method === "GET") {
      const { results } = await env.DB.prepare("SELECT * FROM content_items ORDER BY updated_at DESC LIMIT 300").all();
      return json({ items: results || [] });
    }
    if (path === "/api/admin/content" && request.method === "POST") {
      const { data: d, tooLarge } = await readJson(request);
      if (tooLarge) return json({ error: "حجم درخواست بیش از حد مجاز است." }, 413);
      const bodyText = d && d.body !== undefined && d.body !== null ? d.body : "";
      if (
        !d ||
        typeof d !== "object" ||
        Array.isArray(d) ||
        !["news", "project", "company"].includes(d.type) ||
        !validText(d.title, 180) ||
        !validText(d.excerpt, 500) ||
        typeof bodyText !== "string" ||
        bodyText.length > 15000 ||
        !validImageUrl(d.image_url) ||
        !["draft", "published"].includes(d.status) ||
        (d.lang !== undefined && d.lang !== null && !["fa", "en"].includes(d.lang))
      )
        return json({ error: "اطلاعات محتوا ناقص یا نامعتبر است." }, 422);
      const id = uuid();
      const slug = slugify(d.title) + "-" + id.slice(0, 8);
      const imgUrl = typeof d.image_url === "string" && d.image_url.trim() ? d.image_url.trim() : null;
      await env.DB.prepare("INSERT INTO content_items(id,type,title,slug,excerpt,body,image_url,status,lang) VALUES(?,?,?,?,?,?,?,?,?)")
        .bind(id, d.type, d.title.trim(), slug, d.excerpt.trim(), bodyText, imgUrl, d.status, d.lang ?? "fa")
        .run();
      return json({ ok: true, id }, 201);
    }
    const contentMatch = path.match(/^\/api\/admin\/content\/([\w-]+)$/);
    if (contentMatch && request.method === "PUT") {
      const { data: d, tooLarge } = await readJson(request);
      if (tooLarge) return json({ error: "حجم درخواست بیش از حد مجاز است." }, 413);
      const bodyText = d && d.body !== undefined && d.body !== null ? d.body : "";
      if (
        !d ||
        typeof d !== "object" ||
        Array.isArray(d) ||
        !["news", "project", "company"].includes(d.type) ||
        !validText(d.title, 180) ||
        !validText(d.excerpt, 500) ||
        typeof bodyText !== "string" ||
        bodyText.length > 15000 ||
        !validImageUrl(d.image_url) ||
        !["draft", "published"].includes(d.status) ||
        (d.lang !== undefined && d.lang !== null && !["fa", "en"].includes(d.lang))
      )
        return json({ error: "اطلاعات محتوا ناقص یا نامعتبر است." }, 422);
      const imgUrl = typeof d.image_url === "string" && d.image_url.trim() ? d.image_url.trim() : null;
      const up = await env.DB.prepare(
        "UPDATE content_items SET type=?,title=?,excerpt=?,body=?,image_url=?,status=?,lang=?,updated_at=datetime('now') WHERE id=?",
      )
        .bind(d.type, d.title.trim(), d.excerpt.trim(), bodyText, imgUrl, d.status, d.lang ?? "fa", contentMatch[1])
        .run();
      if (!up.meta.changes) return json({ error: "محتوا پیدا نشد." }, 404);
      return json({ ok: true });
    }
    if (contentMatch && request.method === "DELETE") {
      const del = await env.DB.prepare("DELETE FROM content_items WHERE id=?").bind(contentMatch[1]).run();
      if (!del.meta.changes) return json({ error: "محتوا پیدا نشد." }, 404);
      return json({ ok: true });
    }
    return json({ error: "مسیر مدیریت پیدا نشد." }, 404);
  }

  return json({ error: "Not found" }, 404);
}

export default {
  async fetch(request, env, ctx) {
    try {
      return withCors(await handle(request, env, ctx), corsFor(request, env));
    } catch (e) {
      console.error("dysgroup-api error:", e && e.stack ? e.stack : e);
      return withCors(json({ error: "خطای داخلی سامانه." }, 500), corsFor(request, env));
    }
  },
};
