import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const url = new URL(req.url);
  const callback = url.searchParams.get("callbackUrl") || "";
  const mode = callback.includes("r=1") ? "register" : "login";
  return NextResponse.redirect(new URL("/login?mode=" + mode, req.url));
}
