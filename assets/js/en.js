/* English pages: mobile menu, footer year, content lists, content detail, contact form. */
(function () {
  var API = "https://api.dysgroup.ir";
  var esc = function (v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var safeImg = function (v) { try { return v && new URL(v).protocol === "https:" ? v : ""; } catch (e) { return ""; } };
  var root = document.documentElement.getAttribute("data-root") || "../../";
  var fmtDate = function (value) {
    var text = String(value || "").trim(); if (!text) return "";
    var date = new Date(text.replace(" ", "T") + (/[zZ]|[+-]\d\d:?\d\d$/.test(text) ? "" : "Z"));
    if (isNaN(date.getTime())) return text;
    try { return new Intl.DateTimeFormat("en-GB", { year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Tehran" }).format(date); }
    catch (e) { return text; }
  };

  var toggle = document.querySelector(".menu-toggle");
  var nav = document.querySelector(".main-nav");
  if (toggle && nav) toggle.addEventListener("click", function () {
    var open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open)); toggle.textContent = open ? "×" : "☰";
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && nav && nav.classList.contains("open")) {
      nav.classList.remove("open");
      if (toggle) { toggle.setAttribute("aria-expanded", "false"); toggle.textContent = "☰"; }
    }
  });
  var y = document.getElementById("year"); if (y) y.textContent = new Date().getFullYear();

  var labels = { news: "News", project: "Featured project", company: "Company & product" };
  function loadList(type, targetId, limit, emptyText) {
    var t = document.getElementById(targetId); if (!t) return;
    fetch(API + "/api/content?type=" + type + "&lang=en&limit=" + limit, { headers: { Accept: "application/json" } })
      .then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
      .then(function (d) {
        var items = d.items || [];
        if (!items.length) { t.innerHTML = emptyText ? '<div class="empty-state">' + esc(emptyText) + "</div>" : ""; return; }
        t.innerHTML = items.map(function (i) {
          var img = safeImg(i.image_url);
          return '<a class="cms-card-link" href="' + root + 'en/pages/content.html?id=' + encodeURIComponent(i.id) + '"><article class="cms-card">' +
            (img ? '<img loading="lazy" src="' + esc(img) + '" alt="' + esc(i.title) + '">' : '<div class="cms-card-art"><span>DYS</span></div>') +
            '<div class="cms-card-body"><small>' + labels[type] + "</small><h3>" + esc(i.title) + "</h3><p>" + esc(i.excerpt || "") + "</p><time datetime='" + esc(i.created_at || "") + "'>" + esc(fmtDate(i.created_at)) + "</time><span class=\"cms-read-more\">Read more →</span></div></article></a>";
        }).join("");
      })
      .catch(function () { t.innerHTML = emptyText ? '<div class="empty-state">' + esc(emptyText) + "</div>" : ""; });
  }
  loadList("news", "all-news", 30, "No news items have been published yet.");
  loadList("project", "all-projects", 30, "No projects have been published yet.");
  loadList("company", "company-list", 30, "");

  var box = document.getElementById("content-detail");
  if (box) {
    var id = new URLSearchParams(location.search).get("id"), title = document.getElementById("content-title");
    if (!id) { if (title) title.textContent = "Content not found"; box.textContent = "No content id was provided."; }
    else fetch(API + "/api/content/item?id=" + encodeURIComponent(id) + "&lang=en", { headers: { Accept: "application/json" } })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok || !d.item) throw new Error(); return d.item; }); })
      .then(function (x) {
        var back = { news: "news.html", project: "projects.html", company: "companies.html" }[x.type] || "news.html";
        var backLabel = { news: "News", project: "Projects", company: "Companies & products" }[x.type] || "the list";
        var img = safeImg(x.image_url);
        document.title = x.title + " | DYS GROUP";
        if (title) title.textContent = x.title;
        var ex = document.getElementById("content-excerpt"); if (ex) ex.textContent = x.excerpt || "";
        var backLink = document.getElementById("content-back-link");
        if (backLink) { backLink.href = back; backLink.textContent = "← Back to " + backLabel; }
        box.innerHTML = (img ? '<img class="content-detail-image" src="' + esc(img) + '" alt="' + esc(x.title) + '">' : "") +
          '<div class="content-detail-meta">' + esc(labels[x.type] || "Content") + " · " + esc(fmtDate(x.created_at)) + "</div>" +
          '<div class="content-detail-body">' + esc(x.body || "No full text has been added for this item.") + "</div>";
      })
      .catch(function () { if (title) title.textContent = "Content unavailable"; box.textContent = "This item could not be loaded."; });
  }

  var form = document.getElementById("contact-form");
  if (form) form.addEventListener("submit", function (e) {
    e.preventDefault(); if (!form.reportValidity()) return;
    var btn = form.querySelector('[type="submit"]'), status = document.getElementById("form-status");
    btn.disabled = true; btn.textContent = "Sending…"; status.textContent = ""; status.className = "form-status";
    var payload = {}; new FormData(form).forEach(function (v, k) { payload[k] = v; });
    fetch(API + "/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
      .then(function (r) {
        if (r.ok) { form.reset(); status.className = "form-status success"; status.textContent = "Thank you. Your message has been received."; return; }
        status.className = "form-status error";
        status.textContent = r.status === 429 ? "Too many requests. Please try again in a few minutes." : r.status === 422 ? "Please check your name, phone number, email and message, then try again." : "Your message could not be sent. Please email info@dysgroup.ir.";
      })
      .catch(function () { status.className = "form-status error"; status.textContent = "Could not reach the server. Please email info@dysgroup.ir."; })
      .then(function () { btn.disabled = false; btn.innerHTML = "Send message <span>→</span>"; });
  });
})();
