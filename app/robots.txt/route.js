import { siteUrl } from "../../lib/site.js";
import { robotsTxt } from "../../lib/seo.js";

export const dynamic = "force-dynamic";

export async function GET(req) {
  return new Response(robotsTxt(siteUrl(req)), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
