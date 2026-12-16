import { pub } from "@/lib/api";
import { sessionId } from "@/lib/proof";

const clean = (v) => (v || "").toLowerCase().replace(/^www\./, "").replace(/[^a-z0-9_.-]/g, "").slice(0, 40);

// First-touch source for this visit: ?utm_source, else referring site, else direct.
function source() {
  let s = sessionStorage.getItem("hu_src");
  if (!s) {
    const utm = new URLSearchParams(window.location.search).get("utm_source");
    let ref = "";
    try { ref = document.referrer && new URL(document.referrer).hostname; } catch { ref = ""; }
    s = clean(utm) || (ref && ref !== window.location.hostname ? clean(ref) : "") || "direct";
    sessionStorage.setItem("hu_src", s);
  }
  return s;
}

const device = () => (window.innerWidth < 768 ? "mobile" : window.innerWidth < 1100 ? "tablet" : "desktop");

// One call feeds both Admin → Analytics (first-party) and Google Tag Manager's dataLayer.
export function track(type, data = {}) {
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event: type, ...data });
  pub.post("/events", { session: sessionId(), type, path: window.location.pathname, product_id: data.product_id || null, value: Math.round(data.value || 0), source: source(), device: device() }).catch(() => {});
}

export function loadGtm(id) {
  if (!id || document.getElementById("gtm-js")) return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
  const s = document.createElement("script");
  s.id = "gtm-js"; s.async = true; s.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(s);
}

// Email attribution: links in our emails carry ?em=<id>; we note the click and credit an order placed within 7 days.
const EM_KEY = "hu_em";
export function captureEmailClick(post) {
  const u = new URL(window.location.href);
  const tid = u.searchParams.get("em");
  if (!tid || !/^[A-Za-z0-9_-]{6,20}$/.test(tid)) return;
  localStorage.setItem(EM_KEY, JSON.stringify({ tid, at: Date.now() }));
  post(tid);
  u.searchParams.delete("em");
  window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
}
export function emailRef() {
  try {
    const v = JSON.parse(localStorage.getItem(EM_KEY) || "null");
    return v && Date.now() - v.at < 7 * 864e5 ? v.tid : "";
  } catch { return ""; }
}
