import { sql, ensureSchema } from "../../lib/db.js";
import { siteUrl } from "../../lib/site.js";
import { sitemapXml } from "../../lib/seo.js";

export const dynamic = "force-dynamic";

export async function GET(req) {
  await ensureSchema();
  const rows = await sql()`SELECT id, data FROM items WHERE col = 'docs' ORDER BY created_at DESC LIMIT 5000`;
  const docs = rows.map((r) => ({ id: r.id, updated: r.data?.updated, created: r.data?.created }));
  return new Response(sitemapXml(siteUrl(req), docs), {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" },
  });
}
