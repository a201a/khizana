// عنوان الموقع المطلق: SITE_URL إن ضُبط، ثم نطاق الإنتاج في Vercel، ثم أصل الطلب
export function siteUrl(req) {
  const e = process.env.SITE_URL;
  if (e) return e.replace(/\/+$/, "");
  const v = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (v) return "https://" + v.replace(/^https?:\/\//, "").replace(/\/+$/, "");
  return new URL(req.url).origin;
}
