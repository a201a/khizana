// دوال نقية (بلا اعتماديات) لبناء صفحة الوثيقة وخريطة الموقع. كل النصوص تُهرَّب قبل إدراجها.
export const esc = (t) =>
  String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const trunc = (t, n) => {
  t = String(t || "").replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : t;
};

const iso = (t) => (t ? new Date(Number(t)).toISOString() : "");
const AR = "٠١٢٣٤٥٦٧٨٩";
const ad = (v) => String(v ?? "").replace(/[0-9]/g, (d) => AR[d]);

const SITE_NAME = "خِزانة";
const FONTS =
  "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;600&family=Amiri:wght@400;700&display=swap";

function srcLine(s, scholars) {
  const who = (scholars[s.sch] || {}).name || "";
  return [who, s.title, s.vol ? "ج " + ad(s.vol) : "", s.page ? "ص " + ad(s.page) : ""].filter(Boolean).join("، ");
}

const okUrl = (u) => /^https:\/\//.test(String(u || ""));

// نص الحاشية: العالم، الكتاب (رابطًا إن وُجد الرابط)، المحقق، الناشر، الطبعة، السنة، الجزء، الصفحة
function fnHtml(s, scholars) {
  const who = (scholars[s.sch] || {}).name || "";
  const t = s.title
    ? okUrl(s.url)
      ? `<a class="fnt" href="${esc(s.url)}" target="_blank" rel="noopener nofollow">${esc(s.title)}</a>`
      : `<b class="fnt">${esc(s.title)}</b>`
    : "";
  const parts = [
    esc(who),
    t,
    s.editor ? "تحقيق: " + esc(s.editor) : "",
    esc(s.pub),
    s.ed ? "ط" + esc(ad(s.ed)) : "",
    esc(ad(s.year || "")),
    s.vol ? "ج" + esc(ad(s.vol)) : "",
    s.page ? "ص" + esc(ad(s.page)) : "",
  ].filter(Boolean);
  return parts.join("، ") + "." + (s.note ? " (" + esc(s.note) + ")" : "");
}

// doc: بيانات الوثيقة، ctx: { site, id, scholars:{id:{name,era}}, topics:{id:{name,cat}}, cats:{id:{name,parent}} }
export function docPage(doc, ctx) {
  const { site, id, scholars = {}, topics = {}, cats = {} } = ctx;
  const url = `${site}/d/${id}`;
  const s0 = (doc.sources || [])[0];
  const cite = s0 ? srcLine(s0, scholars) : "";
  const title = trunc(doc.title, 62) + " — " + SITE_NAME;
  const desc = trunc(trunc(doc.text, 95) + (cite ? " — " + cite : ""), 158) || "وثيقة من أرشيف خِزانة.";
  const image = `${site}/og-image.png`;

  const chain = (cid) => {
    const out = [];
    let c = cats[cid],
      n = 0;
    while (c && n++ < 6) {
      out.unshift({ id: cid, name: c.name });
      cid = c.parent;
      c = cats[cid];
    }
    return out;
  };
  const t0 = (doc.topics || [])[0] ? topics[doc.topics[0]] : null;
  const crumbs = [{ name: "الرئيسية", url: site + "/" }];
  if (t0) {
    chain(t0.cat).forEach((c) => crumbs.push({ name: c.name, url: `${site}/#c-${c.id}` }));
    crumbs.push({ name: t0.name, url: `${site}/#t-${doc.topics[0]}` });
  }
  crumbs.push({ name: doc.title, url });

  const keywords = (doc.topics || []).map((t) => (topics[t] || {}).name).filter(Boolean);
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": url + "#article",
        headline: trunc(doc.title, 110),
        description: desc,
        inLanguage: "ar",
        url,
        mainEntityOfPage: { "@type": "WebPage", "@id": url },
        datePublished: iso(doc.created),
        dateModified: iso(doc.updated || doc.created),
        image,
        keywords: keywords.join("، ") || undefined,
        citation: (doc.sources || []).map((s) => srcLine(s, scholars)).filter(Boolean),
        isPartOf: { "@type": "WebSite", name: SITE_NAME, url: site + "/" },
        author: { "@type": "Organization", name: SITE_NAME },
        publisher: { "@type": "Organization", name: SITE_NAME, logo: { "@type": "ImageObject", url: `${site}/icon-512.png` } },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: c.url })),
      },
    ],
  };
  // منع إغلاق وسم السكربت من داخل JSON
  const ldText = JSON.stringify(ld).replace(/</g, "\\u003c");

  const srcs = doc.sources || [];
  const lines = String(doc.text || "")
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const marks = srcs.map((_, i) => `<sup class="fnm"><a href="#fn-${i + 1}" id="fnr-${i + 1}">${ad(i + 1)}</a></sup>`).join("");
  const paras = lines.map((p, i) => `<p>${esc(p)}${i === lines.length - 1 ? marks : ""}</p>`).join("");
  const notes = srcs.length
    ? `<div class="fns"><div class="fnh">${srcs.length > 1 ? "الحواشي" : "الحاشية"}</div>${srcs
        .map((s, i) => `<div class="fni" id="fn-${i + 1}"><span class="fnn">${ad(i + 1)}</span><span class="fnb">${fnHtml(s, scholars)} <a class="fnback" href="#fnr-${i + 1}" aria-label="العودة إلى النص">↩</a></span></div>`)
        .join("")}</div>`
    : "";
  const bc = crumbs
    .map((c, i) => (i === crumbs.length - 1 ? `<span>${esc(c.name)}</span>` : `<a href="${esc(c.url)}">${esc(c.name)}</a>`))
    .join(" › ");

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="index,follow,max-image-preview:large">
<link rel="canonical" href="${esc(url)}">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="theme-color" content="#EBE4D5" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#141714" media="(prefers-color-scheme: dark)">
<meta property="og:type" content="article"><meta property="og:site_name" content="${SITE_NAME}"><meta property="og:locale" content="ar_AR">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(image)}"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${SITE_NAME}: أرشيف وثائقي لمصادر الإمامية">
<meta property="article:published_time" content="${esc(iso(doc.created))}"><meta property="article:modified_time" content="${esc(iso(doc.updated || doc.created))}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(image)}">
<script type="application/ld+json">${ldText}</script>
<link rel="stylesheet" href="${FONTS}">
<style>
:root{color-scheme:light dark;--bg:#EBE4D5;--panel:#F4EFE3;--ink:#1F2723;--muted:#625F52;--line:#CFC4AC;--accent:#36443B}
@media (prefers-color-scheme:dark){:root{--bg:#141714;--panel:#1C201C;--ink:#EBE4D5;--muted:#A8A392;--line:#2C322D;--accent:#C7A979}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:18px/1.9 "IBM Plex Sans Arabic",system-ui,sans-serif}
header,main,footer{max-width:820px;margin:0 auto;padding:0 18px}header{padding-top:16px;padding-bottom:10px;border-bottom:1px solid var(--line)}
header a{font:700 1.6rem "Amiri",serif;color:var(--accent);text-decoration:none}
nav.bc{font-size:.9rem;color:var(--muted);margin:16px 0 4px}nav.bc a{color:var(--muted)}
h1{font-size:1.7rem;line-height:1.5;margin:.3em 0 .6em}
.q{background:var(--panel);border:1px solid var(--line);border-right:4px solid var(--accent);border-radius:10px;padding:6px 20px;font:1.25rem/2.1 "Amiri",serif}
h2{font-size:1.05rem;color:var(--muted);margin:26px 0 8px}
.q sup.fnm{font-size:.7em;padding:0 3px}.q sup.fnm a,.fnn{color:var(--accent);font-weight:700;text-decoration:none}.fns{margin-top:30px;padding-top:12px;border-top:1px solid var(--line);position:relative;font-size:.95rem;line-height:2}.fns::before{content:"";position:absolute;top:-1px;right:0;width:96px;border-top:2px solid var(--ink)}.fnh{color:var(--muted);font-size:.85rem;margin-bottom:6px}.fni{display:flex;gap:10px;align-items:baseline;padding:2px 6px}.fnn{min-width:1.4em;text-align:right;flex:none}a.fnt{color:inherit;border-bottom:1px dashed var(--accent);text-decoration:none}a.fnt::after{content:" ↗";font-size:.78em;color:var(--accent)}.fnt{font-weight:700}.fnback{color:var(--muted);text-decoration:none;margin-inline-start:6px}
.open{display:inline-block;margin:22px 0;padding:10px 20px;border-radius:8px;background:var(--accent);color:var(--bg);text-decoration:none}
footer{color:var(--muted);font-size:.9rem;padding-bottom:40px;border-top:1px solid var(--line);margin-top:30px;padding-top:14px}
</style>
</head>
<body>
<header><a href="/">${SITE_NAME}</a></header>
<main>
<nav class="bc" aria-label="مسار التنقل">${bc}</nav>
<article>
<h1>${esc(doc.title)}</h1>
<h2>النص المنقول</h2>
<div class="q">${paras || "<p>—</p>"}</div>
${doc.note ? `<h2>ملاحظات تحريرية</h2><p>${esc(doc.note)}</p>` : ""}
${notes}
<a class="open" href="/#d-${esc(id)}">فتح في الأرشيف الكامل</a>
</article>
</main>
<footer>أرشيف وثائقي يحفظ النصوص مع مصادرها. المرجع النهائي هو الكتاب المطبوع.</footer>
</body>
</html>`;
}

export function notFoundPage() {
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>الصفحة غير موجودة — ${SITE_NAME}</title></head><body style="font-family:system-ui,sans-serif;text-align:center;padding:60px 20px"><h1>الصفحة غير موجودة</h1><p><a href="/">العودة إلى ${SITE_NAME}</a></p></body></html>`;
}

// docs: [{ id, updated, created }]
export function sitemapXml(site, docs) {
  const u = (loc, last) => `<url><loc>${esc(loc)}</loc>${last ? `<lastmod>${esc(last)}</lastmod>` : ""}</url>`;
  const latest = docs.reduce((m, d) => Math.max(m, Number(d.updated || d.created || 0)), 0);
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` +
    u(site + "/", latest ? iso(latest) : "") +
    docs.map((d) => u(`${site}/d/${d.id}`, iso(d.updated || d.created))).join("") +
    `</urlset>`
  );
}

export function robotsTxt(site) {
  return `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${site}/sitemap.xml\n`;
}
