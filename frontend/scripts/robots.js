// Writes public/robots.txt at build time so the storefront always serves one, pointing at the live sitemap.
const fs = require("fs");
const path = require("path");
for (const line of (fs.existsSync(path.join(__dirname, "..", ".env")) ? fs.readFileSync(path.join(__dirname, "..", ".env"), "utf8") : "").split("\n")) {
  const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
}
const site = (process.env.REACT_APP_SITE_URL || process.env.REACT_APP_BACKEND_URL || "").replace(/\/+$/, "");
const deny = ["/admin", "/checkout", "/account", "/order/", "/wishlist", "/unsubscribe", "/sign-in", "/sign-up"];
const body = ["User-agent: *", "Allow: /", ...deny.map((p) => `Disallow: ${p}`), site ? `Sitemap: ${site}/sitemap.xml` : ""].filter(Boolean).join("\n") + "\n";
fs.writeFileSync(path.join(__dirname, "..", "public", "robots.txt"), body);

// Static sitemap snapshot so /sitemap.xml works on any host; regenerated on every build from the live catalogue.
const api = (process.env.REACT_APP_BACKEND_URL || "").replace(/\/+$/, "");
if (api && typeof fetch === "function") {
  fetch(`${api}/api/sitemap.xml`).then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
    .then((xml) => { if (xml.includes("<urlset")) fs.writeFileSync(path.join(__dirname, "..", "public", "sitemap.xml"), xml); })
    .catch((e) => console.warn("sitemap snapshot skipped:", e));
}
