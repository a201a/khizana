import { sql, ensureSchema } from "./db.js";
import { fingerprint, safeEqual } from "./password.js";

// المالك: بريد وكلمة مرور في متغيرات البيئة OWNER_EMAIL وOWNER_PASSWORD.
// الأعضاء: جدول members وحالتهم pending / approved / rejected / suspended
export const ownerEmail = () => String(process.env.OWNER_EMAIL || "").trim().toLowerCase();
export const ownerPassword = () => String(process.env.OWNER_PASSWORD || "");

export const isOwner = (email) =>
  Boolean(email) && ownerEmail() !== "" && String(email).trim().toLowerCase() === ownerEmail();

// معلومات الحساب: { status, name, pv, hash } أو null إن لم يوجد
export async function memberInfo(email) {
  const e = String(email || "").trim().toLowerCase();
  if (!e) return null;
  if (isOwner(e)) {
    const pw = ownerPassword();
    return pw ? { status: "approved", name: "المالك", pv: fingerprint(pw), hash: null } : null;
  }
  await ensureSchema();
  const rows = await sql()`SELECT status, name, password_hash FROM members WHERE email = ${e} LIMIT 1`;
  if (!rows.length || !rows[0].password_hash) return null;
  return { status: rows[0].status, name: rows[0].name, pv: fingerprint(rows[0].password_hash), hash: rows[0].password_hash };
}

export async function memberStatus(email) {
  const i = await memberInfo(email);
  return i ? i.status : "none";
}

export async function isApproved(email) {
  return (await memberStatus(email)) === "approved";
}

export { safeEqual };
