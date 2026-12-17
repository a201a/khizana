import crypto from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(crypto.scrypt);
const N = 16384, R = 8, P = 1, KEYLEN = 32;

// تشفير كلمة المرور بـ scrypt مع ملح عشوائي (لا تُخزَّن كلمة المرور نفسها أبدًا)
export async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const h = await scrypt(String(pw), salt, KEYLEN, { N, r: R, p: P });
  return `scrypt$${N}$${salt.toString("base64")}$${Buffer.from(h).toString("base64")}`;
}

export async function verifyPassword(pw, stored) {
  try {
    const [k, n, s, h] = String(stored || "").split("$");
    if (k !== "scrypt") return false;
    const want = Buffer.from(h, "base64");
    const got = Buffer.from(await scrypt(String(pw), Buffer.from(s, "base64"), want.length, { N: Number(n), r: R, p: P }));
    return got.length === want.length && crypto.timingSafeEqual(got, want);
  } catch {
    return false;
  }
}

// مقارنة نصين بزمن ثابت
export function safeEqual(a, b) {
  const x = crypto.createHash("sha256").update(String(a)).digest();
  const y = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
}

export const strongEnough = (pw) => typeof pw === "string" && pw.length >= 8 && pw.length <= 200;

// بصمة قصيرة تربط الجلسة بكلمة المرور الحالية: تغيير كلمة المرور يُبطل الجلسات القديمة
export function fingerprint(secretish) {
  return crypto.createHash("sha256").update("pv:" + String(secretish)).digest("base64url").slice(0, 12);
}

// تشغيل كلفة التشفير نفسها حين لا يوجد حساب، لئلا يُعرف وجود البريد من زمن الرد
let DUMMY = null;
export async function dummyVerify(pw) {
  DUMMY = DUMMY || (await hashPassword("dummy-password-for-timing"));
  await verifyPassword(pw, DUMMY);
}
