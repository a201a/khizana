import { sql, ensureSchema } from "../../../lib/db.js";
import { siteUrl } from "../../../lib/site.js";
import { docPage, notFoundPage } from "../../../lib/seo.js";

export const dynamic = "force-dynamic";

const html = (body, status = 200) =>
  new Response(body, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": status === 200 ? "public, s-maxage=300, stale-while-revalidate=3600" : "no-store",
    },
  });

// صفحة وثيقة منشورة، قابلة للفهرسة: وسوم كاملة وبيانات مهيكلة ومحتوى نصي حقيقي
export async function GET(req, { params }) {
  const { id } = await params;
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(String(id || ""))) return html(notFoundPage(), 404);
  await ensureSchema();
  const q = sql();
  const rows = await q`SELECT data FROM items WHERE col = 'docs' AND id = ${id}`;
  if (!rows.length) return html(notFoundPage(), 404);
  const [sch, top, cat] = await Promise.all([
    q`SELECT id, data FROM items WHERE col = 'scholars'`,
    q`SELECT id, data FROM items WHERE col = 'topics'`,
    q`SELECT id, data FROM items WHERE col = 'cats'`,
  ]);
  const map = (r) => Object.fromEntries(r.map((x) => [x.id, x.data]));
  return html(docPage(rows[0].data, { site: siteUrl(req), id, scholars: map(sch), topics: map(top), cats: map(cat) }));
}
