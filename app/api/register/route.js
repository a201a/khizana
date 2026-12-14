import { sql, ensureSchema } from "../../../lib/db.js";
import { signedIn, csrfOk, json } from "../../../lib/guard.js";
import { memberStatus } from "../../../lib/roles.js";

export const dynamic = "force-dynamic";

const MAX_PENDING = 100;

// طلب إنشاء حساب: يتطلب دخولًا بحساب Google موثَّق، ويبقى الطلب pending حتى يوافق المالك
export async function POST(req) {
  if (!csrfOk(req)) return json({ error: "forbidden" }, 403);
  const u = await signedIn();
  if (!u) return json({ error: "unauthorized" }, 401);
  let b;
  try {
    b = await req.json();
  } catch {
    return json({ error: "bad_json" }, 400);
  }
  const name = String(b?.name || "").trim().slice(0, 80);
  const note = String(b?.note || "").trim().slice(0, 500);
  if (name.length < 2 || note.length < 5) return json({ error: "bad_input" }, 400);

  const status = await memberStatus(u.email);
  const me = (s) => json({ signedIn: true, canEdit: s === "approved", isOwner: false, status: s, id: u.email, email: u.email, name });
  if (status === "approved" || status === "pending") return me(status);
  if (status === "suspended") return json({ error: "suspended" }, 403);

  await ensureSchema();
  const q = sql();
  const n = await q`SELECT count(*)::int AS n FROM members WHERE status = 'pending'`;
  if (n[0].n >= MAX_PENDING) return json({ error: "limit" }, 429);

  if (status === "none") {
    await q`INSERT INTO members (email, name, note, status) VALUES (${u.email}, ${name}, ${note}, 'pending')
      ON CONFLICT (email) DO NOTHING`;
    return me("pending");
  }
  // rejected: يُسمح بطلب جديد بعد 24 ساعة من القرار
  const rows = await q`UPDATE members SET name = ${name}, note = ${note}, status = 'pending',
      requested_at = now(), decided_at = NULL, decided_by = NULL
    WHERE email = ${u.email} AND status = 'rejected' AND decided_at < now() - interval '24 hours'
    RETURNING status`;
  if (!rows.length) return json({ error: "limit" }, 429);
  return me("pending");
}
