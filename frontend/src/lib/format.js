export const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
export const off = (p, m) => (m > p ? Math.round(((m - p) / m) * 100) : 0);
export const TAGLINE = "Beyond Trends. Every Outfit Tells a Story.";
export const LOGO = "/logo-sm.webp";

// Resize remote images at the CDN so phones never download 1000px photos for a 300px card.
export function cdn(url, w = 600) {
  if (!url) return url;
  if (url.includes("images.unsplash.com")) return url.replace(/([?&])w=\d+/, `$1w=${w}`).replace(/q=\d+/, "q=70") + (url.includes("auto=format") ? "" : `${url.includes("?") ? "&" : "?"}auto=format`);
  if (url.includes("images.pexels.com")) return url.replace(/([?&])w=\d+/, `$1w=${w}`);
  if (url.includes("res.cloudinary.com")) return url.replace("/upload/", `/upload/f_auto,q_auto,w_${w}/`);
  return url;
}


export const vkey = (color, size) => `${color}|${size}`;
export const stockOf = (p, color, size) => p?.stock?.[vkey(color, size)] || 0;
export const totalStock = (p) => Object.values(p?.stock || {}).reduce((a, b) => a + b, 0);
export const colorStock = (p, color) => (p?.sizes || []).reduce((a, s) => a + stockOf(p, color, s), 0);
export const lineKey = (i) => `${i.product_id}|${i.color}|${i.size}`;

export function nextDrop() {
  const d = new Date();
  const t = new Date(d);
  t.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7));
  t.setHours(20, 0, 0, 0);
  if (t <= d) t.setDate(t.getDate() + 7);
  return t;
}
