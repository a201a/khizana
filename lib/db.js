import { neon } from "@neondatabase/serverless";

let _sql = null;
let _ready = null;

export function sql() {
  if (!_sql) {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL غير مضبوط");
    _sql = neon(process.env.DATABASE_URL);
  }
  return _sql;
}

// ينشئ الجداول عند أول طلب إن لم تكن موجودة
export function ensureSchema() {
  if (_ready) return _ready;
  _ready = (async () => {
    const q = sql();
    await q`CREATE TABLE IF NOT EXISTS items (
      col text NOT NULL,
      id text NOT NULL,
      data jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (col, id)
    )`;
    await q`CREATE TABLE IF NOT EXISTS members (
      email text PRIMARY KEY,
      name text NOT NULL DEFAULT '',
      note text NOT NULL DEFAULT '',
      status text NOT NULL DEFAULT 'pending',
      password_hash text,
      requested_at timestamptz NOT NULL DEFAULT now(),
      decided_at timestamptz,
      decided_by text
    )`;
    await q`ALTER TABLE members ADD COLUMN IF NOT EXISTS password_hash text`;
    await q`CREATE TABLE IF NOT EXISTS auth_throttle (
      key text PRIMARY KEY,
      fails int NOT NULL DEFAULT 0,
      first_at timestamptz NOT NULL DEFAULT now(),
      until timestamptz
    )`;
    await q`CREATE TABLE IF NOT EXISTS assets (
      id text PRIMARY KEY,
      url text NOT NULL,
      name text,
      content_type text,
      size_bytes bigint NOT NULL DEFAULT 0,
      uploaded_by text,
      created_at timestamptz NOT NULL DEFAULT now()
    )`;
  })().catch((e) => {
    _ready = null;
    throw e;
  });
  return _ready;
}
