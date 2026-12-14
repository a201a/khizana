import { sql, ensureSchema } from "../../../../../lib/db.js";
import {
  editor,
  guardWrite,
  isCol,
  okId,
  PRIVATE_COLS,
  MAX_DOC_BYTES,
  json,
} from "../../../../../lib/guard.js";

export const dynamic = "force-dynamic";

async function readBody(req) {
  const text = await req.text();
  if (text.length > MAX_DOC_BYTES) return { err: json({ error: "too_large" }, 413) };
  try {
    const data = JSON.parse(text || "{}");
    if (!data || typeof data !== "object" || Array.isArray(data))
      return { err: json({ error: "bad_body" }, 400) };
    return { data };
  } catch {
    return { err: json({ error: "bad_json" }, 400) };
  }
}

const bad = (col, id) => !isCol(col) || !okId(id);

export async function GET(_req, { params }) {
  const { col, id } = await params;
  if (bad(col, id)) return json({ error: "not_found" }, 404);
  if (PRIVATE_COLS.has(col) && !(await editor())) return json({ error: "unauthorized" }, 401);
  await ensureSchema();
  const rows = await sql()`SELECT data FROM items WHERE col = ${col} AND id = ${id}`;
  if (!rows.length) return json({ exists: false }, 404);
  return json({ exists: true, data: rows[0].data });
}

// استبدال كامل (set)
export async function PUT(req, { params }) {
  const { col, id } = await params;
  if (bad(col, id)) return json({ error: "not_found" }, 404);
  const g = await guardWrite(req);
  if (g.res) return g.res;
  const b = await readBody(req);
  if (b.err) return b.err;
  await ensureSchema();
  const body = JSON.stringify(b.data);
  await sql()`INSERT INTO items (col, id, data) VALUES (${col}, ${id}, ${body}::jsonb)
    ON CONFLICT (col, id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`;
  return json({ ok: true });
}

// دمج جزئي (update)
export async function PATCH(req, { params }) {
  const { col, id } = await params;
  if (bad(col, id)) return json({ error: "not_found" }, 404);
  const g = await guardWrite(req);
  if (g.res) return g.res;
  const b = await readBody(req);
  if (b.err) return b.err;
  await ensureSchema();
  const body = JSON.stringify(b.data);
  const rows = await sql()`UPDATE items SET data = data || ${body}::jsonb, updated_at = now()
    WHERE col = ${col} AND id = ${id} RETURNING id`;
  if (!rows.length) return json({ error: "not_found" }, 404);
  return json({ ok: true });
}

export async function DELETE(req, { params }) {
  const { col, id } = await params;
  if (bad(col, id)) return json({ error: "not_found" }, 404);
  const g = await guardWrite(req);
  if (g.res) return g.res;
  await ensureSchema();
  await sql()`DELETE FROM items WHERE col = ${col} AND id = ${id}`;
  return json({ ok: true });
}
