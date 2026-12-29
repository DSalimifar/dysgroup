const divisions = {
  manufacturing:{key:"manufacturing",number:"01",en:"MANUFACTURING",title:"صنایع تولیدی و چوب",lead:"طراحی، ساخت و نصب مصنوعات چوبی و MDF با توجه به نیاز، فضا و سلیقه مشتری.",intro:"در حوزه صنایع تولیدی و چوب، تمرکز فعالیت گروه بر طراحی، ساخت و نصب کابینت، کمد، تخت‌خواب و سایر مصنوعات MDF، لترون و چوب است. کیفیت اجرا، تناسب طراحی با فضای پروژه و تعهد در فرایند تحویل، اصول راهنمای این فعالیت هستند.",items:["طراحی و اجرای کابینت آشپزخانه","ساخت کمد دیواری و کمدهای سفارشی","طراحی و ساخت تخت‌خواب و مصنوعات چوبی","ساخت مصنوعات MDF و لترون","خدمات نصب و تکمیل پروژه"],color:"manufacturing",record:["بیش از ۱۰ سال سابقه در طراحی، ساخت و نصب کابینت و مصنوعات MDF","فعالیت پیشین با نام MDFSALIMIFAR و سپس با نام «کابینت پرشین» پس از دریافت مجوز از صنف (به‌صورت شخص حقیقی)","همکاری با بانک مرکزی، سازمان بهزیستی کل کشور و مرکز آمار ایران","اجرای پروژه برای تعداد زیادی از مشتریان حقوقی و حقیقی؛ نمونه‌کار در دسترس است"],cta:"برای بررسی سفارش، مشاهده نمونه‌کارها و دریافت اطلاعات بیشتر با ما تماس بگیرید."},
  services:{key:"services",number:"02",en:"PROFESSIONAL SERVICES",title:"خدمات مالی و حسابداری",lead:"خدمات حسابداری و مالیاتی برای نظم‌بخشی به امور مالی و پشتیبانی تصمیم‌های کسب‌وکار.",intro:"حوزه خدمات مالی و حسابداری با هدف کمک به کسب‌وکارها در مدیریت امور مالی، انجام تکالیف مالیاتی و بهبود نظم اطلاعات مالی فعالیت می‌کند. دامنه دقیق خدمات بر اساس نیاز هر مجموعه و توافق طرفین تعیین می‌شود.",items:["خدمات حسابداری و ثبت رویدادهای مالی","تهیه و تنظیم گزارش‌های مالی","خدمات و پیگیری امور مالیاتی","سامان‌دهی اسناد و اطلاعات مالی","پشتیبانی مالی متناسب با نیاز کسب‌وکار"],color:"services",cta:"برای بررسی نیاز مجموعه خود و دریافت مشاوره اولیه با ما در ارتباط باشید."},
  technology:{key:"technology",number:"03",en:"TECHNOLOGY & SOFTWARE",title:"فناوری و نرم‌افزار",lead:"عرضه و توسعه راهکارهای نرم‌افزاری در حوزه‌های حسابداری، مالی و اداری.",intro:"گروه D&Y-S در حوزه فناوری و نرم‌افزار، عرضه و توسعه راهکارهای کاربردی برای مدیریت فرایندهای مالی، حسابداری و اداری را دنبال می‌کند. DAVIYA ACCOUNT یکی از محصولات نرم‌افزاری این مجموعه است که وب‌سایت مستقل خود را دارد.",items:["فروش نرم‌افزارهای حسابداری","راهکارهای نرم‌افزاری مالی و اداری","معرفی و توسعه محصولات دیجیتال","محصول شاخص: DAVIYA ACCOUNT"],color:"technology",cta:"برای آشنایی با محصول داویا، به وب‌سایت مستقل آن مراجعه کنید."},
  agriculture:{key:"agriculture",number:"04",en:"AGRICULTURE & FOOD",title:"کشاورزی و محصولات غذایی",lead:"توسعه فعالیت‌های کشاورزی با تمرکز بر تولید، بسته‌بندی و فروش برنج ایرانی.",intro:"حوزه کشاورزی و محصولات غذایی با تمرکز بر زنجیره ارزش برنج ایرانی تعریف شده است؛ از تولید و تأمین محصول تا بسته‌بندی و عرضه. هدف، توسعه فعالیتی مسئولانه با توجه به کیفیت محصول، اصالت و شفافیت در عرضه است.",items:["تولید و تأمین برنج ایرانی","بسته‌بندی محصولات برنج","فروش و عرضه برنج ایرانی","توسعه زنجیره تأمین و توزیع محصولات کشاورزی"],color:"agriculture",cta:"برای همکاری و دریافت اطلاعات درباره محصولات کشاورزی با ما تماس بگیرید."}
};
const basePath = document.body.dataset.page === "404" ? "" : location.pathname.includes("/pages/") ? "../" : "";
const pagePath = (name) => `${basePath}pages/${name}`;
const enPairs = new Set(["about.html", "divisions.html", "companies.html", "projects.html", "news.html", "careers.html", "contact.html", "investors.html", "privacy.html"]);
const currentFile = location.pathname.split("/").pop() || "";
const enHref = basePath === "../" && enPairs.has(currentFile) ? `${basePath}en/pages/${currentFile}` : `${basePath}en/index.html`;
const header = `
<header class="site-header"><div class="container nav-wrap">
<a class="brand" href="${basePath}index.html" aria-label="DYS Group صفحه اصلی"><span class="brand-mark">D<span>&</span>Y-S</span><span class="brand-name"><strong>DYS GROUP</strong><small>BUSINESS GROUP</small></span></a>
<button class="menu-toggle" aria-label="باز کردن منو" aria-expanded="false">☰</button>
<nav class="main-nav" aria-label="منوی اصلی">
<a href="${basePath}index.html">خانه</a>
<a href="${pagePath("about.html")}">درباره گروه</a>
<div class="nav-drop"><button type="button" aria-expanded="false">حوزه‌های فعالیت</button><div class="mega-menu">
${Object.values(divisions).map(d=>`<a class="mega-item" href="${pagePath(`division.html?id=${d.key}`)}"><i class="mega-dot" style="--accent:var(--${d.color})"></i><span><strong>${d.title}</strong><small>${d.en}</small></span></a>`).join("")}
</div></div>
<a href="${pagePath("companies.html")}">شرکت‌ها و محصولات</a><a href="${pagePath("projects.html")}">پروژه‌ها</a><a href="${pagePath("news.html")}">اخبار</a><a href="https://bazaarak.dysgroup.ir/" target="_blank" rel="noopener">بازارچه</a><a href="${pagePath("careers.html")}">فرصت‌های همکاری</a><a class="language-link" href="${enHref}" lang="en">EN</a>
</nav>
<a class="nav-cta" href="${pagePath("contact.html")}">تماس با ما <span>←</span></a>
</div></header>`;
const footer = `
<footer class="site-footer"><div class="container">
<div class="footer-grid">
<div class="footer-about"><a class="brand" href="${basePath}index.html"><span class="brand-mark">D<span>&</span>Y-S</span><span class="brand-name"><strong>DYS GROUP</strong><small>BUSINESS GROUP</small></span></a><p>گروهی چندرشته‌ای با چشم‌انداز توسعه پایدار؛ فعال در حوزه‌های صنایع تولیدی و چوب، خدمات مالی، فناوری و کشاورزی.</p></div>
<div><h3 class="footer-title">دسترسی سریع</h3><div class="footer-links"><a href="${pagePath("about.html")}">درباره گروه</a><a href="${pagePath("divisions.html")}">حوزه‌های فعالیت</a><a href="${pagePath("companies.html")}">شرکت‌ها و محصولات</a><a href="${pagePath("news.html")}">اخبار و رسانه</a><a href="${pagePath("projects.html")}">پروژه‌ها</a><a href="${pagePath("careers.html")}">فرصت‌های همکاری</a><a href="${pagePath("investors.html")}">سرمایه‌گذاران و همکاران</a><a href="${pagePath("privacy.html")}">حریم خصوصی</a><a href="https://bazaarak.dysgroup.ir/" target="_blank" rel="noopener">بازارچه</a><a class="language-link" href="${enHref}" lang="en">EN</a></div></div>
<div><h3 class="footer-title">حوزه‌های فعالیت</h3><div class="footer-links">${Object.values(divisions).map(d=>`<a href="${pagePath(`division.html?id=${d.key}`)}">${d.title}</a>`).join("")}</div></div>
<div><h3 class="footer-title">ارتباط با گروه</h3><div class="footer-contact-line"><b>تلفن:</b><br><a href="tel:02133301277">۰۲۱-۳۳۳۰۱۲۷۷</a></div><div class="footer-contact-line"><b>ایمیل:</b><br><a href="mailto:info@dysgroup.ir">info@dysgroup.ir</a></div><div class="footer-contact-line"><b>نشانی:</b><br>تهران، اوقاف، بلوار کرج (آزادگان)، خیابان شهید جهانشاهلو، پلاک ۴۷۸، طبقه همکف</div></div>
</div>
<div class="footer-bottom"><span>© <span id="year"></span> D&Y-S | DYS GROUP — تمامی حقوق محفوظ است.</span><span>BUILT ON EXPERTISE · MOVING TOWARD SUSTAINABILITY</span></div>
</div></footer>`;
document.getElementById("site-header")?.insertAdjacentHTML("afterbegin",header);
document.getElementById("site-footer")?.insertAdjacentHTML("afterbegin",footer);
document.getElementById("year")?.replaceChildren(document.createTextNode(new Date().getFullYear()));
const toggle=document.querySelector(".menu-toggle");
const mainNav=document.querySelector(".main-nav");
toggle?.addEventListener("click",()=>{if(!mainNav)return;const open=mainNav.classList.toggle("open");toggle.setAttribute("aria-expanded",String(open));toggle.textContent=open?"×":"☰";});
document.querySelectorAll(".nav-drop>button").forEach(btn=>btn.addEventListener("click",()=>{const parent=btn.parentElement;if(!parent)return;const open=parent.classList.toggle("open");btn.setAttribute("aria-expanded",String(open));}));
document.addEventListener("keydown",e=>{if(e.key==="Escape"){document.querySelectorAll(".nav-drop.open").forEach(d=>{d.classList.remove("open");d.querySelector("button")?.setAttribute("aria-expanded","false");});if(mainNav?.classList.contains("open")){mainNav.classList.remove("open");toggle?.setAttribute("aria-expanded","false");if(toggle)toggle.textContent="☰";}}});
const params=new URLSearchParams(location.search);
if(document.body.dataset.page==="division"){
 const d=divisions[params.get("id")]||divisions.manufacturing;
 document.title=`${d.title} | DYS GROUP`;
 const target=document.getElementById("division-content");
 if(target) target.innerHTML=`
 <section class="page-hero"><div class="container"><div class="breadcrumb"><a href="${basePath}index.html">خانه</a> / <a href="${pagePath("divisions.html")}">حوزه‌های فعالیت</a> / ${d.title}</div><div class="eyebrow"><span class="eyebrow-line"></span> ${d.number} / ${d.en}</div><h1>${d.title}</h1><p>${d.lead}</p></div></section>
 <section class="content-section division-detail ${d.color}"><div class="container content-narrow"><div class="detail-panel"><h2>معرفی حوزه</h2><p>${d.intro}</p><h2 style="margin-top:28px">زمینه‌های فعالیت</h2><div class="detail-points">${d.items.map(x=>`<div class="detail-point">${x}</div>`).join("")}</div>${d.record?`<h2 style="margin-top:28px">سوابق و تجربه</h2><div class="detail-points">${d.record.map(x=>`<div class="detail-point">${x}</div>`).join("")}</div>`:""}</div>
 <div class="related-box"><div><strong>گفت‌وگو درباره همکاری</strong><p>${d.cta}</p></div><a class="btn btn-gold" href="${pagePath("contact.html")}">ارتباط با ما ←</a></div>
 <p class="form-hint" style="margin-top:22px"><a href="${pagePath("divisions.html")}" class="text-link">← بازگشت به همه حوزه‌ها</a></p></div></section>`;
}
if(document.body.dataset.page==="divisions"){
 const grid=document.getElementById("all-divisions");
 if(grid) grid.innerHTML=Object.values(divisions).map(d=>`<a class="division-card ${d.color}" href="${pagePath(`division.html?id=${d.key}`)}"><div class="card-top"><span>${d.number} / ${d.en}</span><span class="round-arrow">↖</span></div><div class="division-icon"><span style="font-size:28px;color:var(--accent)">✳</span></div><h3>${d.title}</h3><p>${d.lead}</p><span class="card-link">مشاهده جزئیات <b>←</b></span></a>`).join("");
}
const API_BASE = "https://api.dysgroup.ir";
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const safeImageUrl = value => { try { return value && new URL(value).protocol === "https:" ? value : ""; } catch { return ""; } };
const formatFaDate = value => {
 const text = String(value || "").trim(); if (!text) return "";
 const date = new Date(text.replace(" ", "T") + (/[zZ]|[+-]\d\d:?\d\d$/.test(text) ? "" : "Z"));
 if (Number.isNaN(date.getTime())) return text;
 try { return new Intl.DateTimeFormat("fa-IR-u-ca-persian", { year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Tehran" }).format(date); }
 catch { return text; }
};
async function loadPublicContent(type, targetId, limit=6){
 const target=document.getElementById(targetId); if(!target) return;
 try {
  const response=await fetch(`${API_BASE}/api/content?type=${encodeURIComponent(type)}&lang=fa&limit=${limit}`,{headers:{Accept:"application/json"}});
  if(!response.ok) throw new Error("content unavailable");
  const data=await response.json(); const items=data.items||[];
  if(!items.length){target.innerHTML='<div class="empty-state">محتوای تأییدشده‌ای برای نمایش ثبت نشده است.</div>';return;}
  target.innerHTML=items.map(item=>{const img=safeImageUrl(item.image_url);return `<a class="cms-card-link" href="${basePath}pages/content.html?id=${encodeURIComponent(item.id)}"><article class="cms-card">${img?`<img loading="lazy" src="${escapeHTML(img)}" alt="${escapeHTML(item.title)}">`:'<div class="cms-card-art"><span>DYS</span></div>'}<div class="cms-card-body"><small>${type==='news'?'اخبار و اطلاعیه':(type==='company'?'شرکت و محصول':'پروژه منتخب')}</small><h3>${escapeHTML(item.title)}</h3><p>${escapeHTML(item.excerpt||'')}</p><time datetime="${escapeHTML(item.created_at||'')}">${escapeHTML(formatFaDate(item.created_at))}</time><span class="cms-read-more">مشاهده متن کامل ←</span></div></article></a>`;}).join("");
 } catch { target.innerHTML='<div class="empty-state">سامانه محتوای سایت هنوز فعال نشده است. این بخش پس از راه‌اندازی پنل مدیریت به‌روزرسانی می‌شود.</div>'; }
}
loadPublicContent("project","featured-projects",3);
loadPublicContent("project","all-projects",30);
loadPublicContent("company","company-list",30);
loadPublicContent("news","all-news",30);
const contactForm=document.querySelector("#contact-form");
contactForm?.addEventListener("submit",async e=>{
 e.preventDefault(); if(!contactForm.reportValidity())return;
 const submit=contactForm.querySelector('[type="submit"]'); const status=document.getElementById("form-status");
 submit.disabled=true; submit.textContent="در حال ارسال…"; if(status) status.textContent="";
 const payload=Object.fromEntries(new FormData(contactForm).entries());
 try{
  const response=await fetch(`${API_BASE}/api/contact`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
  const result=await response.json().catch(()=>({})); if(!response.ok) throw new Error(result.error||"ارسال پیام ناموفق بود.");
  contactForm.reset(); if(status){status.className="form-status success";status.textContent="پیام شما با موفقیت ثبت شد. از ارتباط شما سپاسگزاریم.";}
 }catch(err){if(status){status.className="form-status error";status.textContent=err.message||"ارتباط با سامانه برقرار نشد. لطفاً از ایمیل info@dysgroup.ir استفاده کنید.";}}
 finally{submit.disabled=false;submit.innerHTML='ارسال پیام <span>←</span>';}
});
(()=>{const s=document.createElement("script");s.src=`${basePath}assets/js/analytics.js`;s.defer=true;document.head.appendChild(s);})();
