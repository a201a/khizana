import { sql, ensureSchema } from "./db.js";

// المالك: بريد واحد في OWNER_EMAIL. الأعضاء: جدول members وحالتهم pending / approved / rejected / suspended
export const ownerEmail = () => String(process.env.OWNER_EMAIL || "").trim().toLowerCase();

export const isOwner = (email) =>
  Boolean(email) && ownerEmail() !== "" && String(email).trim().toLowerCase() === ownerEmail();

// حالة البريد: approved للمالك دائمًا، وإلا حالة صفه في الجدول، وإلا none
export async function memberStatus(email) {
  const e = String(email || "").trim().toLowerCase();
  if (!e) return "none";
  if (isOwner(e)) return "approved";
  await ensureSchema();
  const rows = await sql()`SELECT status FROM members WHERE email = ${e} LIMIT 1`;
  return rows.length ? rows[0].status : "none";
}

export async function isApproved(email) {
  return (await memberStatus(email)) === "approved";
}
