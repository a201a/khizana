// يعيد بناء public/index.html من أجزاء مضغوطة (brotli+base64) ويتحقق من سلامتها بـ SHA-256
import fs from "node:fs";
import zlib from "node:zlib";
import crypto from "node:crypto";

const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
const man = JSON.parse(fs.readFileSync("payload/manifest.json", "utf8"));
let b64 = "";
const bad = [];
for (const c of man.chunks) {
  const t = fs.readFileSync("payload/" + c.name, "utf8").replace(/\s+/g, "");
  if (sha(t) !== c.sha256) bad.push(c.name);
  b64 += t;
}
if (bad.length) {
  console.error("CORRUPT_CHUNKS:" + bad.join(","));
  process.exit(1);
}
const html = zlib.brotliDecompressSync(Buffer.from(b64, "base64"));
if (sha(html) !== man.html_sha256 || html.length !== man.html_bytes) {
  console.error("HTML_MISMATCH");
  process.exit(1);
}
// عنوان الموقع المطلق للوسوم (canonical وOpen Graph وغيرها): SITE_URL ثم نطاق الإنتاج في Vercel
let site = (process.env.SITE_URL || "").trim().replace(/\/+$/, "");
if (!site && process.env.VERCEL_PROJECT_PRODUCTION_URL)
  site = "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL.replace(/^https?:\/\//, "").replace(/\/+$/, "");
const out = Buffer.from(html.toString("utf8").split("__SITE_URL__").join(site), "utf8");
fs.writeFileSync("public/index.html", out);
console.log("unpacked public/index.html", html.length, "bytes, sha256 ok, site =", site || "(غير معروف: ضع SITE_URL)");
