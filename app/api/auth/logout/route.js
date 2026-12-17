import { csrfOk, json } from "../../../../lib/guard.js";
import { clearCookieHeader, secureReq } from "../../../../lib/session.js";

export const dynamic = "force-dynamic";

export async function POST(req) {
  if (!csrfOk(req)) return json({ error: "forbidden" }, 403);
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store", "Set-Cookie": clearCookieHeader(secureReq(req)) } });
}
