import crypto from "node:crypto";

export const COOKIE = "khz_session";
export const MAX_AGE = 60 * 60 * 24 * 30;

const key = () => {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error("AUTH_SECRET غير مضبوط أو قصير (16 حرفًا على الأقل)");
  return s;
};
const b64u = (b) => Buffer.from(b).toString("base64url");

// رمز جلسة موقَّع بـ HMAC: لا يمكن تزويره دون AUTH_SECRET
export function signSession({ email, name, pv }) {
  const p = b64u(JSON.stringify({ e: email, n: name || "", pv, exp: Math.floor(Date.now() / 1000) + MAX_AGE }));
  const sig = crypto.createHmac("sha256", key()).update(p).digest("base64url");
  return p + "." + sig;
}

export function readSession(token) {
  try {
    if (!token) return null;
    const [p, sig] = String(token).split(".");
    if (!p || !sig) return null;
    const want = crypto.createHmac("sha256", key()).update(p).digest();
    const got = Buffer.from(sig, "base64url");
    if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) return null;
    const d = JSON.parse(Buffer.from(p, "base64url").toString("utf8"));
    if (!d.e || !d.exp || d.exp < Date.now() / 1000) return null;
    return { email: String(d.e), name: String(d.n || ""), pv: String(d.pv || "") };
  } catch {
    return null;
  }
}

export const secureReq = (req) => process.env.NODE_ENV === "production" || new URL(req.url).protocol === "https:";

export const setCookieHeader = (token, secure) =>
  `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE}${secure ? "; Secure" : ""}`;
export const clearCookieHeader = (secure) =>
  `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}`;
