import { del } from "@vercel/blob";
import { sql, ensureSchema } from "../../../../lib/db.js";
import { guardWrite, json } from "../../../../lib/guard.js";

export const dynamic = "force-dynamic";

const okFileId = (id) => /^[a-f0-9]{32}$/.test(String(id || ""));

// الصور تُقرأ للجميع: تحويل إلى رابط التخزين مع تخزين مؤقت
export async function GET(_req, { params }) {
  const { id } = await params;
  if (!okFileId(id)) return new Response("Not found", { status: 404 });
  await ensureSchema();
  const rows = await sql()`SELECT url FROM assets WHERE id = ${id}`;
  if (!rows.length) return new Response("Not found", { status: 404 });
  return new Response(null, {
    status: 302,
    headers: { Location: rows[0].url, "Cache-Control": "public, max-age=3600" },
  });
}

export async function DELETE(req, { params }) {
  const g = await guardWrite(req);
  if (g.res) return g.res;
  const { id } = await params;
  if (!okFileId(id)) return json({ error: "not_found" }, 404);
  await ensureSchema();
  const rows = await sql()`DELETE FROM assets WHERE id = ${id} RETURNING url`;
  if (rows.length) {
    try {
      await del(rows[0].url);
    } catch {}
  }
  return json({ ok: true });
}
