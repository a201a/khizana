import { NextResponse } from "next/server";
import { clearCookieHeader, secureReq } from "../../../../lib/session.js";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const url = new URL(req.url);
  const callback = url.searchParams.get("callbackUrl") || "/";
  const target = new URL(callback, req.url);
  const safePath = target.origin === url.origin ? target.pathname + target.search + target.hash : "/";
  const response = NextResponse.redirect(new URL(safePath, req.url));
  response.headers.set("Set-Cookie", clearCookieHeader(secureReq(req)));
  response.headers.set("Cache-Control", "no-store");
  return response;
}
