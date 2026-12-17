import { cookies } from "next/headers";
import { COOKIE, readSession } from "./session.js";
import { memberInfo, isOwner } from "./roles.js";

// مجموعات يقرؤها الجميع، ومجموعات للمحررين فقط
export const PUBLIC_COLS = new Set(["cats", "topics", "scholars", "docs"]);
export const PRIVATE_COLS = new Set(["drafts", "log"]);
export const isCol = (c) => PUBLIC_COLS.has(c) || PRIVATE_COLS.has(c);
export const okId = (id) => /^[A-Za-z0-9_-]{1,80}$/.test(String(id || ""));
export const MAX_DOC_BYTES = 1_000_000;

// المستخدم الداخل حاليًا (معتمدًا كان أم لا): الجلسة موقَّعة، وبصمة كلمة المرور ما زالت سارية
export async function signedIn() {
  const c = (await cookies()).get(COOKIE);
  const s = readSession(c?.value);
  if (!s) return null;
  const info = await memberInfo(s.email);
  if (!info || info.pv !== s.pv) return null;
  return { email: s.email.toLowerCase(), name: info.name || s.name, status: info.status };
}

// المحرر المعتمد (أو المالك): تُفحص حالته عند كل طلب، فالإيقاف يسري فورًا
export async function editor() {
  const u = await signedIn();
  if (!u || u.status !== "approved") return null;
  return { email: u.email, name: u.name || u.email, owner: isOwner(u.email) };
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
