import { sql, ensureSchema } from "../../../lib/db.js";
import { editor, isCol, PRIVATE_COLS, json } from "../../../lib/guard.js";

export const dynamic = "force-dynamic";

// GET /api/db?cols=cats,topics,docs  → { cats:[{id,data}], ... }
// المجموعات الخاصة (drafts, log) ترجع فارغة لغير المحرر
export async function GET(req) {
  const cols = [
    ...new Set(
      (new URL(req.url).searchParams.get("cols") || "")
        .split(",")
        .map((x) => x.trim())
        .filter(isCol)
    ),
  ];
  if (!cols.length) return json({});
  await ensureSchema();
  const isEditor = Boolean(await editor());
  const q = sql();
  const out = {};
  for (const c of cols) {
    if (PRIVATE_COLS.has(c) && !isEditor) {
      out[c] = [];
      continue;
    }
    const rows = await q`SELECT id, data FROM items WHERE col = ${c} ORDER BY created_at, id`;
    out[c] = rows.map((r) => ({ id: r.id, data: r.data }));
  }
  return json(out);
}
