import { sql, ensureSchema } from "../../../lib/db.js";
import { guardOwner, json } from "../../../lib/guard.js";
import { isOwner } from "../../../lib/roles.js";
import { hashPassword, strongEnough } from "../../../lib/password.js";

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

// إضافة محرر معتمد مباشرة بكلمة مرور أولية (تُسلَّم له، وله أن يطلب تغييرها من المالك)
export async function POST(req) {
  const g = await guardOwner(req);
  if (g.res) return g.res;
  const b = await bodyOf(req);
  const email = emailOf(b);
  const password = String(b?.password || "");
  if (!email) return json({ error: "bad_email" }, 400);
  if (!strongEnough(password)) return json({ error: "weak_password" }, 400);
  if (isOwner(email)) return json({ error: "exists" }, 409);
  await ensureSchema();
  const q = sql();
  const n = await q`SELECT count(*)::int AS n FROM members`;
  if (n[0].n >= MAX_MEMBERS) return json({ error: "limit" }, 400);
  const name = String(b?.name || "").trim().slice(0, 80);
  const hash = await hashPassword(password);
  const rows = await q`INSERT INTO members (email, name, status, password_hash, decided_at, decided_by)
    VALUES (${email}, ${name}, 'approved', ${hash}, now(), ${g.user.email})
    ON CONFLICT (email) DO NOTHING RETURNING email`;
  if (!rows.length) return json({ error: "exists" }, 409);
  return json({ ok: true });
}

// قبول أو رفض أو إيقاف، أو تعيين كلمة مرور جديدة (تُبطل جلسات صاحبها القديمة)
export async function PATCH(req) {
  const g = await guardOwner(req);
  if (g.res) return g.res;
  const b = await bodyOf(req);
  const email = emailOf(b);
  if (!email) return json({ error: "bad_input" }, 400);
  if (isOwner(email)) return json({ error: "owner" }, 400);
  await ensureSchema();
  const q = sql();
  if (b?.password !== undefined) {
    if (!strongEnough(String(b.password))) return json({ error: "weak_password" }, 400);
    const hash = await hashPassword(String(b.password));
    const r = await q`UPDATE members SET password_hash = ${hash} WHERE email = ${email} RETURNING email`;
    if (!r.length) return json({ error: "not_found" }, 404);
  }
  if (b?.status !== undefined) {
    const status = String(b.status);
    if (!STATUSES.has(status)) return json({ error: "bad_input" }, 400);
    const r = await q`UPDATE members SET status = ${status}, decided_at = now(), decided_by = ${g.user.email}
      WHERE email = ${email} RETURNING email`;
    if (!r.length) return json({ error: "not_found" }, 404);
  }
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
