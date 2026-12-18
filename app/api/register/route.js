import { sql, ensureSchema } from "../../../lib/db.js";
import { signedIn, csrfOk, json } from "../../../lib/guard.js";
import { isOwner } from "../../../lib/roles.js";
import { hashPassword, strongEnough, fingerprint } from "../../../lib/password.js";
import { signSession, setCookieHeader, secureReq } from "../../../lib/session.js";
import { hit, clientIp } from "../../../lib/throttle.js";

export const dynamic = "force-dynamic";

const MAX_PENDING = 100;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

const meBody = (email, name, status) => ({
  signedIn: true, canEdit: status === "approved", isOwner: false, status, id: email, email, name,
});

// إنشاء حساب جديد ببريد وكلمة مرور (يبقى «قيد المراجعة» حتى يوافق المالك).
// وإن كان صاحب حساب مرفوض داخلًا فهذا طلب جديد بعد ٢٤ ساعة من القرار.
export async function POST(req) {
  if (!csrfOk(req)) return json({ error: "forbidden" }, 403);
  let b;
  try {
    b = await req.json();
  } catch {
    return json({ error: "bad_json" }, 400);
  }
  const name = String(b?.name || "").trim().slice(0, 80);
  const note = String(b?.note || "").trim().slice(0, 500);
  if (name.length < 2 || note.length < 5) return json({ error: "bad_input" }, 400);
  await ensureSchema();
  const q = sql();

  const me = await signedIn();
  if (me) {
    // طلب جديد من حساب مرفوض
    if (me.status === "approved" || me.status === "pending") return json(meBody(me.email, me.name, me.status));
    if (me.status === "suspended") return json({ error: "suspended" }, 403);
    const rows = await q`UPDATE members SET name = ${name}, note = ${note}, status = 'pending',
        requested_at = now(), decided_at = NULL, decided_by = NULL
      WHERE email = ${me.email} AND status = 'rejected' AND decided_at < now() - interval '24 hours' RETURNING email`;
    if (!rows.length) return json({ error: "limit" }, 429);
    return json(meBody(me.email, name, "pending"));
  }

  const email = String(b?.email || "").trim().toLowerCase();
  const password = String(b?.password || "");
  if (!EMAIL.test(email) || email.length > 254) return json({ error: "bad_email" }, 400);
  if (!strongEnough(password)) return json({ error: "weak_password" }, 400);
  if (isOwner(email)) return json({ error: "exists" }, 409);
  if (await hit("reg:" + clientIp(req), { max: 5, windowMin: 60, lockMin: 60 })) return json({ error: "limit" }, 429);
  const n = await q`SELECT count(*)::int AS n FROM members WHERE status = 'pending'`;
  if (n[0].n >= MAX_PENDING) return json({ error: "limit" }, 429);

  const hash = await hashPassword(password);
  const rows = await q`INSERT INTO members (email, name, note, status, password_hash)
    VALUES (${email}, ${name}, ${note}, 'pending', ${hash}) ON CONFLICT (email) DO NOTHING RETURNING email`;
  if (!rows.length) return json({ error: "exists" }, 409);
  const token = signSession({ email, name, pv: fingerprint(hash) });
  return Response.json(meBody(email, name, "pending"), {
    headers: { "Cache-Control": "no-store", "Set-Cookie": setCookieHeader(token, secureReq(req)) },
  });
}
