import { sql, ensureSchema } from "../../../lib/db.js";
import { guardOwner, json } from "../../../lib/guard.js";
import { isOwner } from "../../../lib/roles.js";

export const dynamic = "force-dynamic";

const MAX_MEMBERS = 200;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
const STATUSES = new Set(["approved", "rejected", "suspended"]);

async function bodyOf(req) {
  try {
    return await req.json();
  } catch {
    return {};
  }
}
const emailOf = (b) => {
  const e = String(b?.email || "").trim().toLowerCase();
  return EMAIL.test(e) && e.length <= 254 ? e : "";
};

// قائمة الأعضاء والطلبات: للمالك فقط
export async function GET(req) {
  const g = await guardOwner(req);
  if (g.res) return g.res;
  await ensureSchema();
  const rows = await sql()`SELECT email, name, note, status, requested_at, decided_at FROM members ORDER BY requested_at DESC`;
  return json({ members: rows });
}

// إضافة محرر معتمد مباشرة
export async function POST(req) {
  const g = await guardOwner(req);
  if (g.res) return g.res;
  const email = emailOf(await bodyOf(req));
  if (!email) return json({ error: "bad_email" }, 400);
  if (isOwner(email)) return json({ error: "exists" }, 409);
  await ensureSchema();
  const q = sql();
  const n = await q`SELECT count(*)::int AS n FROM members`;
  if (n[0].n >= MAX_MEMBERS) return json({ error: "limit" }, 400);
  const rows = await q`INSERT INTO members (email, status, decided_at, decided_by)
    VALUES (${email}, 'approved', now(), ${g.user.email})
    ON CONFLICT (email) DO UPDATE SET status = 'approved', decided_at = now(), decided_by = ${g.user.email}
    WHERE members.status <> 'approved' RETURNING email`;
  if (!rows.length) return json({ error: "exists" }, 409);
  return json({ ok: true });
}

// قبول أو رفض أو إيقاف
export async function PATCH(req) {
  const g = await guardOwner(req);
  if (g.res) return g.res;
  const b = await bodyOf(req);
  const email = emailOf(b);
  const status = String(b?.status || "");
  if (!email || !STATUSES.has(status)) return json({ error: "bad_input" }, 400);
  if (isOwner(email)) return json({ error: "owner" }, 400);
  await ensureSchema();
  const rows = await sql()`UPDATE members SET status = ${status}, decided_at = now(), decided_by = ${g.user.email}
    WHERE email = ${email} RETURNING email`;
  if (!rows.length) return json({ error: "not_found" }, 404);
  return json({ ok: true });
}

export async function DELETE(req) {
  const g = await guardOwner(req);
  if (g.res) return g.res;
  const email = emailOf(await bodyOf(req));
  if (!email) return json({ error: "bad_email" }, 400);
  await ensureSchema();
  await sql()`DELETE FROM members WHERE email = ${email}`;
  return json({ ok: true });
}
