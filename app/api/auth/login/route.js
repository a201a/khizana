import { sql, ensureSchema } from "../../../../lib/db.js";
import { csrfOk, json } from "../../../../lib/guard.js";
import { isOwner, ownerPassword, memberInfo } from "../../../../lib/roles.js";
import { verifyPassword, safeEqual, dummyVerify } from "../../../../lib/password.js";
import { signSession, setCookieHeader, secureReq } from "../../../../lib/session.js";
import { hit, isLocked, clearKey, clientIp } from "../../../../lib/throttle.js";

export const dynamic = "force-dynamic";

// تسجيل الدخول ببريد وكلمة مرور. المحاولات الخاطئة محدودة: ٥ لكل بريد و٣٠ لكل عنوان IP خلال ١٥ دقيقة
export async function POST(req) {
  if (!csrfOk(req)) return json({ error: "forbidden" }, 403);
  let b;
  try {
    b = await req.json();
  } catch {
    return json({ error: "bad_json" }, 400);
  }
  const email = String(b?.email || "").trim().toLowerCase().slice(0, 254);
  const password = String(b?.password || "").slice(0, 200);
  if (!email || !password) return json({ error: "invalid" }, 401);

  const ek = "login:" + email, ik = "loginip:" + clientIp(req);
  if ((await isLocked(ek)) || (await isLocked(ik))) return json({ error: "locked" }, 429);

  let ok = false;
  if (isOwner(email)) {
    const pw = ownerPassword();
    ok = pw !== "" && safeEqual(password, pw);
  } else {
    await ensureSchema();
    const rows = await sql()`SELECT password_hash FROM members WHERE email = ${email} LIMIT 1`;
    if (rows.length && rows[0].password_hash) ok = await verifyPassword(password, rows[0].password_hash);
    else await dummyVerify(password);
  }
  if (!ok) {
    await hit(ek, { max: 5, windowMin: 15, lockMin: 15 });
    await hit(ik, { max: 30, windowMin: 15, lockMin: 15 });
    return json({ error: "invalid" }, 401);
  }
  await clearKey(ek);
  const info = await memberInfo(email);
  if (!info) return json({ error: "invalid" }, 401);
  const token = signSession({ email, name: info.name, pv: info.pv });
  return Response.json(
    { signedIn: true, canEdit: info.status === "approved", isOwner: isOwner(email), status: info.status, id: email, email, name: info.name || email },
    { headers: { "Cache-Control": "no-store", "Set-Cookie": setCookieHeader(token, secureReq(req)) } }
  );
}
