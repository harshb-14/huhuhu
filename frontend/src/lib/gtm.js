// Google Tag Manager, loaded the safe way:
// - the standard container snippet (dataLayer + gtm.start), not a hand-rolled one
// - only after the page has loaded and the browser is idle, so it never delays first paint (Lighthouse LCP/TBT)
// - never on the admin area, where staff see customer data
// - skipped when the browser sends Do Not Track / Global Privacy Control
// Which tags actually run is controlled inside the GTM container, so keep access to it limited to people you trust.
const DEFAULT_ID = process.env.REACT_APP_GTM_ID || "GTM-TL9F4QBQ";
// Admin → Settings can override the container; the last config is cached in localStorage so repeat visits honour it at once.
const containerId = () => { try { return JSON.parse(localStorage.getItem("hu_config_v1") || "{}").gtm_id || DEFAULT_ID; } catch { return DEFAULT_ID; } };

export function loadGtm() {
  const GTM_ID = containerId();
  if (!/^GTM-[A-Z0-9]+$/.test(GTM_ID) || window.__gtmLoaded) return;
  if (location.pathname.startsWith("/admin")) return;
  if (navigator.doNotTrack === "1" || navigator.globalPrivacyControl) return;
  window.__gtmLoaded = true;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;
  document.head.appendChild(s);
}

export function loadGtmWhenIdle() {
  const go = () => (window.requestIdleCallback ? window.requestIdleCallback(loadGtm, { timeout: 4000 }) : setTimeout(loadGtm, 2000));
  if (document.readyState === "complete") go(); else window.addEventListener("load", go, { once: true });
}
