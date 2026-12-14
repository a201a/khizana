import { put } from "@vercel/blob";
import { sql, ensureSchema } from "../../../lib/db.js";
import { editor, guardWrite, json } from "../../../lib/guard.js";

export const dynamic = "force-dynamic";

// حد الدوال في Vercel لحجم الطلب نحو 4.5 ميغابايت
const MAX_BYTES = 4 * 1024 * 1024;
const OK_TYPES = /^(image\/(png|jpe?g|webp|gif)|application\/pdf)$/;

export async function GET() {
  if (!(await editor())) return json({ error: "unauthorized" }, 401);
  await ensureSchema();
  const rows = await sql()`SELECT id, url, name, content_type, size_bytes FROM assets ORDER BY created_at DESC`;
  return json({
    assets: rows.map((r) => ({
      id: r.id,
      url: "/_blob/" + r.id,
      name: r.name,
      contentType: r.content_type,
      sizeBytes: Number(r.size_bytes),
    })),
  });
}

export async function POST(req) {
  const g = await guardWrite(req);
  if (g.res) return g.res;
  let file;
  try {
    file = (await req.formData()).get("file");
  } catch {
    return json({ error: "bad_form" }, 400);
  }
  if (!file || typeof file === "string") return json({ error: "no_file" }, 400);
  if (file.size > MAX_BYTES) return json({ error: "too_large" }, 413);
  if (!OK_TYPES.test(file.type || "")) return json({ error: "bad_type" }, 415);
  await ensureSchema();
  const id = crypto.randomUUID().replace(/-/g, "");
  const safe = String(file.name || "file").replace(/[^A-Za-z0-9._-]/g, "_").slice(-80);
  const blob = await put(`khizana/${id}-${safe}`, file, {
    access: "public",
    addRandomSuffix: false,
    contentType: file.type,
  });
  await sql()`INSERT INTO assets (id, url, name, content_type, size_bytes, uploaded_by)
    VALUES (${id}, ${blob.url}, ${file.name || ""}, ${file.type}, ${file.size}, ${g.user.email})`;
  return json({ id, url: "/_blob/" + id });
}
