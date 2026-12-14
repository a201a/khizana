import { auth } from "../auth.js";
import { isApproved, isOwner } from "./roles.js";

// مجموعات يقرؤها الجميع، ومجموعات للمحررين فقط
export const PUBLIC_COLS = new Set(["cats", "topics", "scholars", "docs"]);
export const PRIVATE_COLS = new Set(["drafts", "log"]);
export const isCol = (c) => PUBLIC_COLS.has(c) || PRIVATE_COLS.has(c);
export const okId = (id) => /^[A-Za-z0-9_-]{1,80}$/.test(String(id || ""));
export const MAX_DOC_BYTES = 1_000_000;

// يتحقق من الجلسة ومن أن البريد ما زال معتمدًا الآن (فيُمنع المحرر المحذوف فورًا)
export async function editor() {
  const s = await auth();
  const email = String(s?.user?.email || "").trim().toLowerCase();
  if (!email || !(await isApproved(email))) return null;
  return { email, name: s.user.name || email, owner: isOwner(email) };
}

export const json = (data, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

// الترويسة المخصصة تجبر المتصفح على فحص مسبق، فتُمنع طلبات الكتابة من مواقع أخرى
export const csrfOk = (req) => req.headers.get("x-khizana") === "1";

export async function guardWrite(req) {
  if (!csrfOk(req)) return { res: json({ error: "forbidden" }, 403) };
  const u = await editor();
  if (!u) return { res: json({ error: "unauthorized" }, 401) };
  return { user: u };
}

export async function guardOwner(req) {
  if (!csrfOk(req)) return { res: json({ error: "forbidden" }, 403) };
  const u = await editor();
  if (!u) return { res: json({ error: "unauthorized" }, 401) };
  if (!u.owner) return { res: json({ error: "owner_only" }, 403) };
  return { user: u };
}

// أي مستخدم داخل بحساب Google موثَّق (معتمدًا كان أم لا)
export async function signedIn() {
  const s = await auth();
  const email = String(s?.user?.email || "").trim().toLowerCase();
  return email ? { email, name: s.user.name || "" } : null;
}
