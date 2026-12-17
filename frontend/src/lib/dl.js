// GA4-standard ecommerce events for Google Tag Manager's dataLayer (what GA4, Google Ads, Meta Pixel and Clarity tags read).
// Separate from lib/analytics.js, which feeds the first-party Admin → Analytics.
const CUR = "INR";

export const itemOf = (p, o = {}) => ({
  item_id: p.id || p.product_id,
  item_name: p.name,
  item_brand: "HuHuHu",
  item_category: p.category,
  price: p.price,
  quantity: o.qty || 1,
  ...(p.mrp > p.price ? { discount: p.mrp - p.price } : {}),
  ...((o.color || o.size) ? { item_variant: [o.color, o.size].filter(Boolean).join(" / ") } : {}),
  ...(o.list ? { item_list_name: o.list, index: o.index } : {}),
});
export const cartItems = (cart) => cart.map((i) => itemOf(i, { qty: i.qty, color: i.color, size: i.size }));

const layer = () => (window.dataLayer = window.dataLayer || []);
export function push(event, params = {}) { layer().push({ event, ...params }); }

// Ecommerce events clear the previous ecommerce object first, as GA4 requires, so items never leak between events.
export function ecom(event, items, extra = {}) {
  const value = extra.value ?? Math.round(items.reduce((a, i) => a + i.price * i.quantity, 0) * 100) / 100;
  layer().push({ ecommerce: null });
  layer().push({ event, ecommerce: { currency: CUR, value, items, ...extra } });
}

// Enhanced conversions / Meta advanced matching: SHA-256 of the trimmed, lower-cased email and the E.164 phone. Never sent in plain text.
async function sha256(v) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
export async function userData({ email, phone }) {
  try {
    const e = (email || "").trim().toLowerCase();
    const d = (phone || "").replace(/\D/g, "").slice(-10);
    return { ...(e ? { sha256_email_address: await sha256(e) } : {}), ...(d.length === 10 ? { sha256_phone_number: await sha256("+91" + d) } : {}) };
  } catch { return {}; }
}

// A purchase is reported once per order, even if the confirmation page is reloaded or reopened from email.
export async function purchase(o) {
  const key = `hu_dl_purchase_${o.id}`;
  try { if (localStorage.getItem(key)) return; localStorage.setItem(key, "1"); } catch { /* storage blocked: report anyway */ }
  const prior = Number(localStorage.getItem("hu_dl_orders") || 0);
  try { localStorage.setItem("hu_dl_orders", String(prior + 1)); } catch { /* ignore */ }
  const user_data = await userData({ email: o.address?.email || o.email, phone: o.address?.phone });
  layer().push({ ecommerce: null });
  layer().push({
    event: "purchase", user_data, customer_type: prior ? "returning" : "new",
    ecommerce: {
      transaction_id: o.order_number, currency: CUR, value: o.total, shipping: o.shipping || 0, tax: 0, ...(o.coupon ? { coupon: o.coupon } : {}),
      items: o.items.map((i) => itemOf(i, { qty: i.qty, color: i.color, size: i.size })),
    },
  });
}
