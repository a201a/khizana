import { sql, ensureSchema } from "./db.js";

// تحديد المحاولات في قاعدة البيانات (يعمل مع Serverless): بعد max محاولات خلال windowMin دقيقة يُقفل المفتاح lockMin دقيقة
export async function hit(key, { max, windowMin, lockMin }) {
  await ensureSchema();
  const rows = await sql()`
    INSERT INTO auth_throttle (key, fails, first_at) VALUES (${key}, 1, now())
    ON CONFLICT (key) DO UPDATE SET
      fails = CASE WHEN auth_throttle.first_at < now() - make_interval(mins => ${windowMin}) THEN 1 ELSE auth_throttle.fails + 1 END,
      first_at = CASE WHEN auth_throttle.first_at < now() - make_interval(mins => ${windowMin}) THEN now() ELSE auth_throttle.first_at END,
      until = CASE WHEN (CASE WHEN auth_throttle.first_at < now() - make_interval(mins => ${windowMin}) THEN 1 ELSE auth_throttle.fails + 1 END) >= ${max}
                   THEN now() + make_interval(mins => ${lockMin}) ELSE auth_throttle.until END
    RETURNING fails, (until IS NOT NULL AND until > now()) AS locked`;
  return rows[0]?.locked === true;
}

export async function isLocked(key) {
  await ensureSchema();
  const rows = await sql()`SELECT 1 FROM auth_throttle WHERE key = ${key} AND until IS NOT NULL AND until > now()`;
  return rows.length > 0;
}

export async function clearKey(key) {
  await ensureSchema();
  await sql()`DELETE FROM auth_throttle WHERE key = ${key}`;
}

export const clientIp = (req) =>
  (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
